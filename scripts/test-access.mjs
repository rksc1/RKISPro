import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const db = new PGlite({ extensions: { pgcrypto } });
const runFile = async path => db.exec(await readFile(new URL("../" + path, import.meta.url), "utf8"));
const scalar = async (sql, values = []) => Object.values((await db.query(sql, values)).rows[0])[0];
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb);
    alter default privileges in schema public grant all on tables to anon, authenticated;
  `);
  await runFile("supabase/schema.sql");
  await runFile("supabase/migrations/20261124_vendor_audits.sql");
  await runFile("supabase/rpc_accept_bid.sql");
  await runFile("supabase/migrations/20261129_access_controls.sql");
  await runFile("supabase/migrations/20261129_access_controls.sql");
  await runFile("supabase/migrations/20261129_financial_transactions.sql");
  for (const role of ["anon", "authenticated"]) {
    assert.equal(await scalar(`select count(*) from pg_tables where schemaname='public'
      and (not rowsecurity or has_table_privilege($1, format('public.%I',tablename), 'select,insert,update,delete,truncate'))`, [role]), 0);
    for (const fn of ["public.accept_bid(uuid,uuid,uuid,uuid,numeric)", "public.can_read_private_file(text,text,uuid)"]) {
      assert.equal(await scalar("select has_function_privilege($1,$2,'execute')", [role, fn]), false);
    }
  }
  const profile = await scalar(`insert into auth.users(email,raw_user_meta_data)
    values ('test@example.invalid','{"role":"admin"}') returning id`);
  assert.equal(await scalar("select role from public.profiles where id=$1", [profile]), "customer");
  const customer = await scalar(`insert into customers(name,email,password,phone,company_name,location)
    values ('buyer','buyer@example.invalid','fixture','','','') returning id`);
  const vendor = await scalar(`insert into vendors(company_name,owner_name,phone,email,password,gst_number,location,services,machinery,capacity,status,id_proof_url)
    values ('workshop','','','vendor@example.invalid','fixture','','','{}','{}','','Approved','/kyc') returning id`);
  const rfq = await scalar(`insert into marketplace_requests(customer_id,project_title,description,service_type,material_type,location,deadline,drawing_urls)
    values ($1,'job','test','fabrication','steel','Bilaspur',current_date,array['/drawing']) returning id`, [customer]);
  const allowed = (ref,role,id) => scalar("select public.can_read_private_file($1,$2,$3)", [ref,role,id]);
  const stranger = "a0000000-0000-4000-8000-000000000001";
  assert.equal(await allowed("/drawing","customer",customer), true);
  assert.equal(await allowed("/drawing","customer",stranger), false);
  assert.equal(await allowed("/kyc","customer",customer), false);
  assert.equal(await allowed("/drawing","vendor",vendor), false);
  await db.query("insert into vendor_notifications(request_id,vendor_id) values ($1,$2)", [rfq,vendor]);
  assert.equal(await allowed("/drawing","vendor",vendor), true);
  await db.query("update vendors set is_suspended=true where id=$1", [vendor]);
  assert.equal(await allowed("/drawing","vendor",vendor), false);
  assert.equal(await allowed("/kyc","admin",stranger), false);
  await db.query("update profiles set role='admin' where id=$1", [profile]);
  await db.query("insert into admins(id,name,email,password,auth_user_id) values ($1,'staff','staff@example.invalid','fixture',$2)", [stranger,profile]);
  assert.equal(await allowed("/kyc","admin",stranger), true);
  await db.query("update vendors set is_suspended=false where id=$1", [vendor]);
  const quote = await scalar("insert into vendor_quotes(vendor_id,request_id,amount,timeline,notes) values($1,$2,90000,'1 week','fixture') returning id",[vendor,rfq]);
  assert.equal(Number(await scalar("select (review_quote($1,'approved',$2,'',true,10)).buyer_amount",[quote,stranger])),100000);
  assert.equal(await scalar("select status from marketplace_requests where id=$1",[rfq]),"quotes_ready");
  const award = () => scalar("select (award_quote($1,$2,$3,100000)).id",[customer,rfq,quote]);
  await assert.rejects(scalar("select award_quote($1,$2,$3,99000)",[customer,rfq,quote]),/price changed/);
  const ids = await Promise.all([award(),award()]);
  assert.equal(ids[0],ids[1]);
  const pid=ids[0];
  assert.equal(await scalar("select count(*) from projects where request_id=$1",[rfq]),1);
  assert.equal(await scalar("select count(*) from activity_logs where entity_id=$1",[pid]),1);
  const event = (kind,entity) => scalar("select apply_gateway_event('', $1::jsonb)",[JSON.stringify({event:kind,payload:{[kind.startsWith("refund")?"refund":"payment"]:{entity}}})]);
  const captured={id:"pay_fixture",order_id:"order_fixture",amount:10000000,currency:"INR",status:"captured"};
  assert.equal(await event("payment.captured",captured),"unmatched");
  await db.query("insert into payments(project_id,customer_id,vendor_id,payment_type,payment_direction,amount,status,payment_method,razorpay_order_id,created_by_role) values($1,$2,$3,'advance','customer_to_platform',100000,'pending','razorpay','order_fixture','customer')",[pid,customer,vendor]);
  assert.equal(await event("payment.captured",{...captured,id:"wrong",amount:100}),"mismatch");
  assert.equal(await event("payment.captured",captured),"applied");
  assert.equal(await event("payment.captured",captured),"applied");
  const totals = async () => (await db.query("select total_received,profit_amount,pending_vendor_payout,pending_customer_balance from project_financials where project_id=$1",[pid])).rows.map(r=>Object.values(r).map(Number))[0];
  assert.deepEqual(await totals(),[100000,10000,90000,0]);
  const payout=()=>scalar("select (record_payout($1,$2,85000,'utr1','PO-1',$3)).id",[pid,vendor,stranger]);
  assert.equal(await payout(),await payout());
  await assert.rejects(scalar("select record_payout($1,$2,5100,'utr2','QC-1',$3)",[pid,vendor,stranger]),/exceeds/);
  const refund={id:"refund_fixture",payment_id:"pay_fixture",amount:100000,currency:"INR"};
  assert.equal(await event("refund.processed",refund),"applied");
  assert.equal(await event("refund.processed",refund),"applied");
  assert.deepEqual(await totals(),[99000,9900,5000,1000]);
  const receipt=()=>scalar("select (record_receipt($1,'final','customer_to_platform',500,'paid','bank','ref1','',$2)).id",[pid,stranger]);
  assert.equal(await receipt(),await receipt());
  assert.deepEqual(await totals(),[99500,9950,5000,500]);
  const cost=()=>scalar("select record_project_cost($1,'qa','lab-1',850,$2)",[pid,stranger]);
  assert.equal(await cost(),await cost());
  assert.equal(Number(await scalar("select project_direct_cost($1)",[pid])),850);
  assert.equal((await totals())[1]-850,9100);
  assert.equal(await event("refund.processed",{...refund,id:"refund_balance",amount:9900000}),"applied");
  assert.equal(await event("payment.captured",captured),"applied");
  assert.deepEqual(await totals(),[500,50,5000,99500]);
  await runFile("supabase/migrations/20261129_financial_transactions.sql");
  assert.deepEqual(await totals(),[500,50,5000,99500]);
  console.log("Award retries, gateway reconciliation, partial refund, payout limits and gross spread passed.");
  await db.query("update profiles set status='suspended' where id=$1", [profile]);
  assert.equal(await allowed("/kyc","admin",stranger), false);
  console.log("Database migrations, signup roles, grants and private file permissions passed.");
  await db.exec("create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$");
  await runFile("supabase/migrations/20261130_workshop_qc.sql");
  await assert.rejects(db.query("insert into vendor_notifications(request_id,vendor_id) values ($1,$2)",[rfq,vendor]),/Verify workshop/);
  const inspector = await scalar("insert into auth.users(email,raw_user_meta_data) values ('qc@example.invalid','{}') returning id");
  await db.query("insert into qc_inspectors(profile_id,name,partner_pan) values ($1,'Inspector','ABCDE1234Z')",[inspector]);
  await db.query("select qc_setup('assign',$1,$2,$3)",[pid,stranger,{email:"qc@example.invalid"}]);
  const inspect = (gate,passed) => scalar("select inspect_job($1,$2,$3,'physical inspection record',100)",[pid,gate,passed]);
  await assert.rejects(inspect(1,true),/assignment/);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[inspector]);
  assert.equal(await scalar("select count(*) from inspector_jobs()"),1);
  await assert.rejects(inspect(2,true),/sequence/);
  await inspect(1,false);
  await assert.rejects(inspect(2,true),/sequence/);
  await inspect(1,true);
  await inspect(2,true);
  await assert.rejects(db.query("update projects set status='completed' where id=$1",[pid]),/Final dimensional/);
  const release = await inspect(3,true);
  await db.query("select qc_setup('workshop',$1,$2,$3)",[vendor,stranger,{reference:"verified-fixture",tolerance:"0.5",independent:true}]);
  await db.query("update vendors set gst_number='fixture', pan_number='WORKS1234Z', agreement_accepted=true where id=$1",[vendor]);
  const audit = badge => db.query("insert into vendor_audits(vendor_id,auditor_name,badge_awarded) values ($1,'fixture',$2)",[vendor,badge]);
  await audit("bronze");
  assert.equal(await scalar("select cleared_workshop($1)",[vendor]),true);
  const newRfq = await scalar("insert into marketplace_requests(customer_id,project_title,description,service_type,material_type,location,deadline) values ($1,'job','fixture','fabrication','steel','Bilaspur',current_date) returning id",[customer]);
  const requirements = tolerance => db.query("select qc_setup('requirements',$1,$2,$3)",[newRfq,stranger,{badge:"bronze",tolerance}]);
  const route = () => db.query("insert into vendor_notifications(request_id,vendor_id) values ($1,$2)",[newRfq,vendor]);
  await requirements("0.02");
  await assert.rejects(route(),/Verify workshop/);
  await requirements("1");
  await route();
  await scalar("select record_receipt($1,'final','customer_to_platform',90000,'paid','bank','qc-balance','',$2)",[pid,stranger]);
  const releasePayment = (amount,reference) => scalar("select record_payout($1,$2,$3,$4,$5,$6)",[pid,vendor,amount,reference,release,stranger]);
  await releasePayment(75,"qc-transfer-1");
  await assert.rejects(releasePayment(26,"qc-transfer-2"),/release ID/);
  await audit("none");
  await assert.rejects(releasePayment(25,"qc-transfer-3"),/Verified project workshop/);
  await assert.rejects(inspect(3,true),/sequence/);
  await db.query("update projects set status='completed' where id=$1",[pid]);
  assert.equal(await scalar("select count(*) from inspector_jobs()"),0);
  console.log("Workshop routing, inspector assignment, rejection, retry and dispatch release passed.");
} finally {
  await db.close();
}
