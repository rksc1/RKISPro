import { getAdminFromCookie } from "@/lib/auth";
import { getSupabase } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function QcSetup({kind,id}:{kind:"workshop"|"requirements"|"assign";id:string}) {
  const admin=await getAdminFromCookie();
  if(!admin) return null;
  const register=kind==="assign"?await getSupabase().rpc("qc_register",{pid:id}):null;
  if(register?.error) throw new Error("Inspection register unavailable");
  async function save(form:FormData) {
    "use server";
    const actor=await getAdminFromCookie();
    if(!actor) throw new Error("Admin access required");
    const details={reference:String(form.get("reference")??""),tolerance:String(form.get("tolerance")??""),independent:form.has("independent"),badge:String(form.get("badge")??""),email:String(form.get("email")??"")};
    const {error}=await getSupabase().rpc("qc_setup",{kind,target:id,actor:actor.id,details});
    if(error) throw new Error(error.message);
    revalidatePath("/admin/"+({workshop:"vendors",requirements:"requests",assign:"projects"}[kind])+"/"+id);
  }
  return <section className="grid gap-3 rounded border bg-white p-5"><form action={save} className="grid gap-3">
    {kind==="workshop" && <><label>Verified GST, PAN, Udyam, bank and signed Contracts A and D dossier reference <input name="reference" required /></label><label><input name="independent" type="checkbox" /> Verified independent bidding workshop</label></>}
    {kind!=="assign" && <label>{kind==="workshop"?"Verified workshop tolerance":"Required job tolerance"} (± mm) <input name="tolerance" type="number" step="any" min="0.000001" required /></label>}
    {kind==="requirements" && <label>Minimum audited tier <select name="badge">{["iron","bronze","silver","gold"].map(x=><option key={x}>{x}</option>)}</select></label>}
    {kind==="assign" && <label>Registered independent inspector email <input name="email" type="email" required /></label>}
    <button>{kind==="assign"?"Assign inspector":kind==="requirements"?"Save job requirements":"Save workshop clearance"}</button>
  </form>{register?.data?.map(r=><p key={r.release_id}>Gate {r.gate} · {r.passed?"Passed":"Rejected"} · {r.evidence} · INR {r.payout_limit} · {r.release_id}</p>)}</section>;
}
