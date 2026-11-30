import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseAuthClient } from "@/lib/db";

async function inspectorClient() {
  const token = (await cookies()).get("rkispro_qc")?.value;
  if (!token) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: "Bearer " + token } }, auth: { persistSession: false, autoRefreshToken: false }
  });
}

async function login(form: FormData) {
  "use server";
  const { data,error } = await getSupabaseAuthClient().auth.signInWithPassword({ email:String(form.get("email")), password:String(form.get("password")) });
  if (error || !data.session) redirect("/qc?error=login");
  (await cookies()).set("rkispro_qc",data.session.access_token,{httpOnly:true, sameSite:"strict", secure:process.env.NODE_ENV==="production",path:"/qc",maxAge:data.session.expires_in});
  redirect("/qc");
}

async function submit(form: FormData) {
  "use server";
  const db=await inspectorClient();
  if (!db) redirect("/qc");
  const {error}=await db.rpc("inspect_job",{pid:String(form.get("project")),g:Number(form.get("gate")),ok:form.get("decision")==="pass",proof:String(form.get("proof")),cap:Number(form.get("cap") || 0)});
  redirect(error?"/qc?error=inspection":"/qc");
}

export default async function QualityPortal({searchParams}:{searchParams:Promise<{error?:string}>}) {
  const db=await inspectorClient();
  const jobs=db?await db.rpc("inspector_jobs"):null;
  const message=(await searchParams).error;
  return <main className="mx-auto grid max-w-3xl gap-6 p-8"><h1 className="text-2xl font-bold">Independent quality inspections</h1>
    {message && <p role="alert">{message==="login"?"Sign-in failed.":"Inspection could not be recorded. Check the gate and assignment."}</p>}
    {!jobs || jobs.error ? <form action={login} className="grid gap-3"><label>Email <input type="email" name="email" required /></label><label>Password <input type="password" name="password" required /></label><button>Sign in</button></form> :
    <>{jobs.data?.length===0 && <p>No active assignments.</p>}
    {jobs.data?.map((job:{project_id:string;title:string;next_gate:number;last_evidence:string|null;release_id:string|null})=><form key={job.project_id} action={submit} className="grid gap-3 rounded border p-4">
      <h2>{job.title}</h2><input type="hidden" name="project" value={job.project_id}/>
      <p>Latest evidence: {job.last_evidence || "Awaiting inspection"}</p>{job.release_id && <p>Release ID: {job.release_id}</p>}
      <label>Gate <select name="gate"><option value="0">Signed PO advance</option>{job.next_gate<=3 && <option value={job.next_gate}>{["","1 · Material heat number and MTC before cutting","2 · Weld and fit-up before paint","3 · Dimensions before dispatch"][job.next_gate]}</option>}</select></label>
      <label>Measurements and signed inspection or PO reference <textarea name="proof" required /></label>
      <label>Maximum payout released (INR) <input type="number" name="cap" min="0" step="0.01" defaultValue="0"/></label>
      <button name="decision" value="pass">Sign release</button><button name="decision" value="reject">Reject and request rework</button>
    </form>)}</>}
  </main>;
}
