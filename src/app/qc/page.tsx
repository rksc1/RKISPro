import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { WorkSummary, WorkspaceNotice, WorkspaceStatus } from "@/components/ui/WorkspaceQueue";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { getSupabase, getSupabaseAuthClient } from "@/lib/db";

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
  redirect(error ? "/qc?error=inspection" : "/qc?saved=inspection");
}


const gateNames = ["PO advance record", "Gate 1 · Material before cutting", "Gate 2 · Weld and fit-up", "Gate 3 · Dimensions before dispatch"];

function InspectionForm({ projectId, gate }: { projectId: string; gate: number }) {
  return (
    <form action={submit} className="grid grid-cols-[minmax(0,1fr)] gap-4 border-t border-line pt-4">
      <input type="hidden" name="project" value={projectId} />
      <input type="hidden" name="gate" value={gate} />
      <h3 className="text-lg font-semibold text-slate-900">{gateNames[gate]}</h3>
      <Textarea label={gate === 0 ? "Signed purchase order reference and advance terms" : "Measurements, findings and signed inspection reference"} name="proof" rows={4} required />
      <Input label="Maximum payout authorised by this release (INR)" type="number" name="cap" min="0" step="0.01" defaultValue="0" required />
      <p className="text-xs text-slate-600">Enter zero when this record authorises no payout. Attachments should remain in the private project records.</p>
      <div className="flex flex-wrap gap-3">
        <Button name="decision" value="pass" type="submit">{gate === 0 ? "Authorise PO advance" : "Pass inspection and sign release"}</Button>
        <Button name="decision" value="reject" type="submit" variant="danger">{gate === 0 ? "Reject advance" : "Record failure and request rework"}</Button>
      </div>
    </form>
  );
}

async function logout() {
  "use server";
  (await cookies()).set("rkispro_qc", "", { path: "/qc", maxAge: 0 });
  redirect("/qc");
}

export default async function QualityPortal({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const db = await inspectorClient();
  const jobs = db ? await db.rpc("inspector_jobs") : null;
  const history = new Map<string, { gate: number; passed: boolean; evidence: string; release_id: string; payout_limit: number }[]>();
  for (const job of jobs?.data ?? []) {
    const result = await getSupabase().rpc("qc_register", { pid: job.project_id });
    if (result.error) throw new Error("Inspection history unavailable");
    history.set(job.project_id, result.data ?? []);
  }
  const { error: message, saved } = await searchParams;
  return (
    <main className="portal-surface min-h-screen px-4 py-8 [overflow-wrap:anywhere]">
      <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6">
        <header className="portal-heading flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Independent quality inspections</h1>
          {db && <form action={logout}><Button variant="secondary" type="submit">Sign out</Button></form>}
        </header>
        {message && <WorkspaceNotice error>{message === "login" ? "Sign-in failed. Check your email and password." : "Inspection could not be recorded. Check the assignment and current gate before trying again."}</WorkspaceNotice>}
        {jobs && !jobs.error && saved === "inspection" && <WorkspaceNotice>Inspection decision recorded.</WorkspaceNotice>}
        {!jobs || jobs.error ? (
          <form action={login} className="ui-panel grid grid-cols-[minmax(0,1fr)] gap-4 p-5 sm:p-6">
            <Input label="Inspector email" type="email" name="email" autoComplete="username" required />
            <Input label="Password" type="password" name="password" autoComplete="current-password" required />
            <Button type="submit">Sign in</Button>
          </form>
        ) : <>
          {jobs.data?.length === 0 && <EmptyState title="No active assignments" description="Contact Quality & Compliance if you were expecting an inspection assignment." />}
          {jobs.data?.map((job: { project_id: string; title: string; next_gate: number; last_evidence: string | null; release_id: string | null }) => {
            const records = history.get(job.project_id) ?? [];
            const rework = records.find(record => record.gate === job.next_gate)?.passed === false;
            const complete = job.next_gate > 3;
            const advanceAuthorised = records.some(record => record.gate === 0 && record.passed);
            return (
              <Card key={job.project_id} className="grid min-w-0 gap-5">
                <h2 className="text-xl font-bold">{job.title}</h2>
                <WorkSummary owner="Assigned to you"
                  status={<WorkspaceStatus tone={complete ? "complete" : rework ? "blocked" : "attention"}>
                    {complete ? "All three gates passed" : rework ? "Rework required" : "Awaiting inspection"}
                  </WorkspaceStatus>}
                  nextAction={complete ? "Review inspection and release history" : gateNames[job.next_gate]}
                />
                <ol className="grid gap-2 sm:grid-cols-3" aria-label="Inspection gate progress">
                  {["Material", "Weld / fit-up", "Final dimensions"].map((label, index) => {
                    const complete = job.next_gate > index + 1;
                    const current = job.next_gate === index + 1;
                    return <li key={label} aria-current={current ? "step" : undefined} className="grid gap-2 rounded-md border border-line p-3">
                      <span className="text-sm font-semibold">Gate {index + 1} · {label}</span>
                      <WorkspaceStatus tone={complete ? "complete" : current ? (rework ? "blocked" : "attention") : "neutral"}>
                        {complete ? "Passed" : current ? (rework ? "Rework required" : "Ready for inspection") : "Awaiting prior gate"}
                      </WorkspaceStatus>
                    </li>;
                  })}
                </ol>
                <div className="grid gap-2 break-words border-b pb-4 text-sm text-slate-600">
                  <p><strong>Latest evidence:</strong> {job.last_evidence || "Awaiting inspection"}</p>
                  {job.release_id && <p><strong>Latest release ID:</strong> {job.release_id}</p>}
                </div>
                {!complete && <InspectionForm projectId={job.project_id} gate={job.next_gate} />}
                <details className="border-t pt-4">
                  <summary className="cursor-pointer py-2 font-semibold">Inspection and rework history</summary>
                  <ol className="grid gap-3 pt-3">
                    {records.map(record => <li key={record.release_id} className="grid gap-1 break-words rounded border p-3 text-sm">
                      <strong>{gateNames[record.gate]}</strong>
                      <WorkspaceStatus tone={record.passed ? "complete" : "blocked"}>{record.passed ? "Passed" : "Rejected"}</WorkspaceStatus>
                      <p className="whitespace-pre-wrap">{record.evidence}</p>
                      <p>Authorised limit INR {Number(record.payout_limit).toLocaleString("en-IN")}</p>
                      <p>Record {record.release_id}</p>
                    </li>)}
                  </ol>
                </details>
                <details className="border-t pt-4">
                  <summary className="cursor-pointer py-2 font-semibold">PO advance authorisation</summary>
                  <div className="pt-3">{advanceAuthorised ? <WorkspaceStatus tone="complete">PO advance authorised</WorkspaceStatus> : <InspectionForm projectId={job.project_id} gate={0} />}</div>
                </details>
              </Card>
            );
          })}
        </>}
      </div>
    </main>
  );
}
