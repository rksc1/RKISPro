# RKISPro Marketplace
Managed Industrial RFQ Marketplace Platform

One-line summary:
RKISPro is a B2B industrial fabrication marketplace connecting customers with verified fabrication vendors through a managed RFQ workflow.

Foundation for a B2B industrial RFQ marketplace built with Next.js App Router, Tailwind CSS, Supabase, Cloudinary, bcrypt, and protected cookie sessions.

## Architecture

- App routes live in `src/app`
- Reusable UI lives in `src/components`
- Shared integrations live in `src/lib`
- Supabase table/domain types live in `src/models`
- Business logic lives in `src/services`
- Route protection helpers live in `src/middleware`
- Shared types live in `src/types`
- Supabase SQL schema lives in `supabase/schema.sql`

## Current Scope

- Public routes: `/`, `/about`, `/services`, `/contact`
- Customer routes: `/customer/register`, `/customer/login`, `/customer/dashboard`
- Vendor routes: `/vendor/register`, `/vendor/login`, `/vendor/dashboard`
- Admin routes: `/admin/login`, `/admin/dashboard`, `/admin/vendors`, `/admin/requests`
- Separate customer, vendor, and admin cookies
- Customer and vendor registration
- Vendor logo and factory file uploads through Cloudinary
- Admin vendor approval, rejection, reactivation, and deactivation
- Admin vendor filters by location, services, and machinery
- Dashboard placeholders for future RFQ workflows

RFQ logic is intentionally not implemented yet.

## Setup

```bash
npm install
npm run dev
```

Create `.env.local` from `.env.example` before running the app.

For a new database, apply `supabase/schema.sql`, then the repository migrations in filename order. For an existing installation, back up the database and apply the pending migrations, including `20261129_access_controls.sql`. Run `npm run test:access` to exercise the schema and permission checks against an isolated PostgreSQL engine.

Admin access requires a confirmed Supabase Auth identity, an active admin profile, and an explicit `admins.auth_user_id` binding. A database operator must independently verify the staff member and Auth UUID before provisioning. In one transaction, set the verified profile?s role to `admin` and status to `active`, and insert or update its matching admin row with the same email and Auth UUID. Preserve existing admin row IDs so their audit history remains linked. For a new row, use `supabase-auth-managed` in the legacy password column. Each existing admin requires individual review. All roles must sign in again after deployment.

To run SQL from your machine instead of the Supabase SQL editor, use either the Supabase CLI with a linked project or `psql` with the database connection string from Supabase.

## Confidential file rollout

Configure a private OCI Object Storage bucket in the tenancy home region and grant the application identity object read/write access only to that bucket. Set the server-side OCI variables from `.env.example` through the deployment secret store. Set the endpoint to the tenancy?s S3-compatible path-style HTTPS endpoint. Confirm anonymous object reads are denied and monitor storage against the 20 GB budget. The portal stores relative file references and checks the current user before issuing a 60-second download link. Configure an ingress request-body limit appropriate to the 40 MiB file-batch limit, allowing for multipart overhead.

After deploying the schema and application together, run `node --env-file=.env.local scripts/migrate-private-files.mjs` against the intended environment for counts of legacy references. Review unknown references separately. With the private bucket and backup verified, add `--apply` to copy the supported Cloudinary objects, verify their contents, and update references. The migration preserves concurrent edits and supports retries. Re-run the inventory, check authorized and unrelated accounts, then have the storage administrator invalidate legacy public delivery URLs and cached copies for migrated confidential assets. Retain public workshop media. Check Cloudinary inventory for orphaned uploads as well as database-referenced objects.

## Stage 1 finance rollout

Apply `supabase/migrations/20261129_financial_transactions.sql` in staging before deploying the matching application. Existing project prices are preserved. Existing unawarded quotes need commercial review to set their buyer price. For new awards, the workshop bid is its payable and the buyer price is the bid divided by one minus the approved gross spread, rounded to paise.

Enable signed Razorpay events for `payment.captured`, `payment.failed`, and `refund.processed`. Monitor `gateway_events` for unmatched or mismatched events. After verifying and correcting an order mapping, an operator can replay stored unmatched events with `select public.apply_gateway_event(transport_id,payload) from public.gateway_events where result='unmatched'`. Investigate any duplicate gateway identifiers before migrating. Reconcile historical checkout confirmations, refunds and transfers against provider and bank evidence before relying on rebuilt balances.

Each offline receipt needs a bank or voucher reference. Each workshop payout needs its UTR and signed PO or QC release reference. Record direct costs from vouchers. Collected gross spread and contribution are operational measures. Obtain CA sign-off on invoice and tax treatment and Corporate Advocate review for binding payment terms before external use.

## Workshop eligibility and independent QC rollout

Apply `supabase/migrations/20261130_workshop_qc.sql` after the finance migration and before deploying the matching application. In staging, use the admin vendor page to record the verified private dossier reference, independence check and achievable tolerance. Confirm a physical audit is on file. Set the minimum tier and tolerance on each open RFQ before routing it. Existing workshops and open RFQs need these reviews too.

Provision each independent inspector with a dedicated Supabase Auth account. A database administrator records its Auth UUID, inspector name and verified partner PAN in `public.qc_inspectors`. Assign the inspector by email on the admin project page. Set `active=false` to revoke inspection access. Keep the underlying signed evidence in private storage and enter its reference in the register.

Inspectors sign in at `/qc` and record material verification before cutting, weld and fit-up verification before painting, and final dimensional release before dispatch. Record failed inspections and reinspect after rework. For a workshop transfer, enter the approved amount limit against the signed PO advance or QC release, then use its release UUID and the bank transfer reference on the finance page. Existing open projects require reviewed evidence before their next payout or delivery update.
