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

Before publishing a revised refund policy, reconcile the public copy and founder legal-kit draft with the signed Stage 1 customer PO, the separate workshop PO, and the actual gateway and bank workflows. Confirm who approves cancellations, initiates eligible refunds, communicates the decision, and reconciles it. Obtain Corporate Advocate approval for the public policy and CA approval for related credit-note or tax treatment before publishing.

## Admin ownership rollout

Verify that both December 1 SQL files are present in the target database before applying `20261208_admin_assignment_history.sql`. The December 1 files share a filename version prefix. If the deployment tracker uses that prefix as its unique key, reconcile its history against the actual schema and Auth trigger with the database operator before applying anything. Review previously suspended admins before running the December 1 auth reconciliation, which sets matched profiles to active.

In staging, verify that staff can assign, reassign, and clear ownership from RFQ review and Team work. Check that the assignment history records the actor and both owners, a suspended staff member is unavailable for new assignments, and an unrelated customer or workshop cannot access the admin pages. Confirm that customer signup and resend links preserve the enquiry destination through the configured Supabase Auth redirect allow-list.

## Staff workspace pilot

Apply `20261209_staff_workspaces.sql` after the ownership-history migration. Before deploying the matching app, a database operator must independently verify the founder's existing `public.admins.id`, its `auth_user_id` binding, confirmed Auth email, and active admin profile. Insert that verified admin ID into `public.master_admins` and check that `public.staff_access(<verified admin UUID>)` reports `master: true`. The migration grants no accounts by default. Schedule deployment only after checking this prerequisite, since legacy admin screens and APIs require the Master Admin grant in the new app.

Sign in with the verified Master Admin account and open **Team access** to assign verified staff to Customer & Commercial as Staff or Lead. Staff see their assigned RFQs. Leads see the intake queues and can assign to active Commercial members. Spot-check an assigned private drawing, an unrelated private file, a direct legacy admin URL, and access removal with a separate test account before inviting staff. Historical RFQ ownership remains available; review existing owners against the new department roster. The six-hour overdue view follows the existing RFQ intake threshold.

Apply `20261210_sourcing_workspace.sql` after the staff workspace migration. Assign verified Sourcing staff and a lead through **Team access**. Mark an RFQ **Ready for sourcing** in Commercial to put its latest review note into the Sourcing handoff queue. Sourcing leads assign owners independently of Commercial. Before anyone invites workshops, Master Admin must approve the RFQ and record its minimum workshop tier and tolerance. Test the handoff, a blocked or ineligible workshop, a repeated invitation, and access removal in staging.

Use **Workshop verification** to assign an audit coordinator and record scheduling or verification blockers. Final workshop clearance and Finance use the existing tools. Sourcing tracks vendor response status and does not see bid pricing or private KYC files.

Apply `20261211_operations_workspace.sql` after the Sourcing migration. Assign verified Operations staff and a lead in **Team access**. Awarded RFQs appear as projects in **New awards**. Leads assign project or site-visit owners. Owners record internal dates, blockers, and QC or finance follow-up in the update history. Operations sees inspection outcomes and whether an advance receipt is recorded. Inspection sign-off, official dates, project status, site-visit vendor dispatch, and payment approvals still use the existing controls. In staging, check a new award, a site visit, an overdue milestone, and revoked file access with separate accounts.

Apply `20261212_quality_workspace.sql` after Operations and grant verified staff **Quality & Compliance** access. Quality leads assign the internal owner and an active, confirmed independent inspector. Operations project requests marked **Awaiting QC** appear in **From Operations**. Quality coordination notes return to the scoped Operations record. Use **Rework** for failed physical gates that have no subsequent pass, and **Workshop audit follow-up** to read Sourcing’s latest update and log coordination. Independent inspectors still decide the physical gates in `/qc`; the coordination workflow changes neither release decisions nor payout caps. In staging, verify the handoff, a failed gate, reassignment of an inspector, and removal of a Quality membership.

Apply `20261213_finance_workspace.sql` after Quality. Assign verified Finance staff and a lead in **Team access**. The **From Operations** queue receives projects flagged **Awaiting finance**. Match posted receipts, payouts and refunds to statement or voucher evidence. A changed payment amount, refund amount, or status requires a fresh match. Submit a payout against a signed PO or QC release. A Finance Lead or Master Admin who did not prepare it reviews the request. Follow the approved manual bank workflow, then record the completed transfer using its UTR. Avoid recording the same transfer through both the Finance workspace and the legacy Master Admin ledger. Verify lead/staff separation, cap enforcement, and repeated UTR submission in staging before rollout. The existing two-bill payment model and signed gateway reconciliation remain in use.

## Workshop eligibility and independent QC rollout

Apply `supabase/migrations/20261130_workshop_qc.sql` after the finance migration and before deploying the matching application. In staging, use the admin vendor page to record the verified private dossier reference, independence check and achievable tolerance. Confirm a physical audit is on file. Set the minimum tier and tolerance on each open RFQ before routing it. Existing workshops and open RFQs need these reviews too.

Provision each independent inspector with a dedicated Supabase Auth account. A database administrator records its Auth UUID, inspector name and verified partner PAN in `public.qc_inspectors`. Assign the inspector by email on the admin project page. Set `active=false` to revoke inspection access. Keep the underlying signed evidence in private storage and enter its reference in the register.

Inspectors sign in at `/qc` and record material verification before cutting, weld and fit-up verification before painting, and final dimensional release before dispatch. Record failed inspections and reinspect after rework. For a workshop transfer, enter the approved amount limit against the signed PO advance or QC release, then use its release UUID and the bank transfer reference on the finance page. Existing open projects require reviewed evidence before their next payout or delivery update.
