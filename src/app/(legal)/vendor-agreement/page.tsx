import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vendor Agreement | RKISPro",
  description: "Summary of the RKISPro workshop onboarding and marketplace obligations."
};

export default function VendorAgreementPage() {
  return <div className="grid gap-8">
    <header className="border-b border-white/10 pb-8">
      <h1 className="font-display text-3xl font-extrabold text-white">Vendor Agreement</h1>
      <p className="mt-2 text-sm text-navy-100">Workshop onboarding summary</p>
    </header>
    <div className="prose-legal grid gap-8 text-sm leading-relaxed text-navy-100/80">
      <p>This page summarises the obligations that apply when a workshop or technician joins RKISPro. The signed agreement presented during onboarding and any job-specific purchase order govern the commercial relationship.</p>
      <section className="grid gap-3"><h2 className="font-display text-xl font-bold text-white">Workshop information</h2><p>Keep GST, PAN, Udyam, bank, contact, capability and workshop details accurate. Access to RFQs and payouts depends on approval, the applicable physical audit, and the required job documentation.</p></section>
      <section className="grid gap-3"><h2 className="font-display text-xl font-bold text-white">Job confidentiality</h2><p>Use buyer drawings, photographs, specifications and pricing only to evaluate or execute the assigned job. Do not share them with another party or use them to bypass RKISPro.</p></section>
      <section className="grid gap-3"><h2 className="font-display text-xl font-bold text-white">Quality and delivery</h2><p>Follow the agreed material, tolerance, inspection, packing and delivery requirements. Provide evidence requested at the material, weld and final dimensional checks, and cooperate with rework when an inspection identifies a variance.</p></section>
      <section className="grid gap-3"><h2 className="font-display text-xl font-bold text-white">Independent QC boundary</h2><p>Marks Engineering &amp; Co. acts as an independent quality and audit partner. It does not bid on or execute customer portal jobs as a competing workshop.</p></section>
      <p className="border-t border-white/10 pt-5 text-xs text-navy-100/60">Final legal wording requires review by the company&apos;s Corporate Advocate before external execution.</p>
    </div>
  </div>;
}
