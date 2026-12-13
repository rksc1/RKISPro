import { CustomerLayout } from "@/components/layout/CustomerLayout";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { ManagedRFQForm } from "@/components/ui/ManagedRFQForm";
import { Textarea } from "@/components/ui/Textarea";
import { Camera, ChevronDown, MessageSquare, ShieldCheck, Sparkles, UploadCloud } from "lucide-react";
import type { ReactNode } from "react";

function Section({ title, helper, children }: { title: string; helper: string; children: ReactNode }) {
  return (
    <section className="grid gap-4">
      <div>
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs sm:text-sm text-[var(--ui-paper-muted)]">{helper}</p>
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  );
}

export default async function NewCustomerRequestPage({
  searchParams,
}: {
  searchParams?: Promise<{
    serviceType?: string;
    materialType?: string;
    quantity?: string;
    budgetRange?: string;
    description?: string;
    projectTitle?: string;
    category?: string;
  }>;
}) {
  const params = searchParams ? await searchParams : {};
  const hasPreFilledBudget = Boolean(params.budgetRange || params.quantity);
  const whatsappNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/[^0-9]/g, "");
  const hasWhatsApp = /^[1-9][0-9]{7,14}$/.test(whatsappNumber) && whatsappNumber !== "919999999999";

  return (
    <CustomerLayout title="Request a fabrication quote">
      <Card className="mx-auto max-w-3xl">
        <div className="mb-6 grid gap-3 border-b border-slate-200 pb-5 sm:grid-cols-3" aria-label="RFQ steps">
          <div className="flex items-start gap-2"><span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-[var(--ui-forest)] text-xs font-bold text-white">1</span><span className="text-xs font-semibold text-slate-800">Describe the job</span></div>
          <div className="flex items-start gap-2"><span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-bold text-slate-700">2</span><span className="text-xs font-semibold text-slate-600">Add files and context</span></div>
          <div className="flex items-start gap-2"><span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-200 text-xs font-bold text-slate-700">3</span><span className="text-xs font-semibold text-slate-600">Review and submit</span></div>
        </div>
        {/* Quick Helper Banner */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[var(--ui-paper-line)] bg-[var(--ui-forest-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--ui-forest)] text-white shadow-sm">
              <Camera className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--ui-forest)]">
                <Sparkles className="size-3 text-[var(--ui-forest)]" />
                Hand-Drawn Sketches &amp; Mobile Photos Accepted
              </div>
              <p className="mt-0.5 text-xs text-[var(--ui-forest)]">
                No CAD drawings? Just snap a photo of your sketch or an existing part. We connect you with verified local workshops.
              </p>
            </div>
          </div>
          {hasWhatsApp && <a
            href={`https://wa.me/${whatsappNumber}?text=Hi%20RKISPro%2C%20I%20have%20a%20metal%20fabrication%20requirement%20and%20want%20a%20quote.`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--ui-forest)] bg-[var(--ui-forest)] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--ui-forest-hover)]"
          >
            <MessageSquare className="size-3.5" />
            <span>Send on WhatsApp</span>
          </a>}
        </div>

        <ManagedRFQForm>
          <div className="grid gap-8">
            <Section
              title="Describe the job"
              helper="Tell us what you want to make. Plain language is completely fine!"
            >
              <Input
                label="What are you making? (Title)"
                name="projectTitle"
                defaultValue={params.projectTitle || ""}
                placeholder="e.g. Iron Main Gate / SS Balcony Railing / Factory Roof Shed / Storage Trolley"
                required
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Category of Work"
                  name="serviceType"
                  defaultValue={params.serviceType || "Fabrication"}
                  placeholder="e.g. Home Gate, Railing, Shed, Machining, Welding"
                  required
                />
                <Input
                label="Material or grade (enter ‘Unsure’ if unknown)"
                  name="materialType"
                  defaultValue={params.materialType || ""}
                  placeholder="e.g. Mild Steel (Iron), Stainless Steel (SS), Aluminum"
                  required
                />
              </div>

              <Textarea
                label="Description & Rough Dimensions"
                name="description"
                defaultValue={params.description || ""}
                placeholder="Describe approx height, length, design style, or intended use. (e.g., 10ft wide sliding gate with wooden finish inserts, or 50ft of SS staircase railing)..."
                rows={4}
                required
              />

              {/* Front and Center File Upload */}
              <div className="rounded-2xl border-2 border-dashed border-[var(--ui-paper-line)] bg-[var(--ui-paper)] p-5 text-center">
                <UploadCloud className="mx-auto size-8 text-[var(--ui-forest)] mb-2" />
                <p className="text-sm font-bold text-slate-800">
                  Upload Photos, Sketches or Drawings
                </p>
                <p className="text-xs text-[var(--ui-paper-muted)] mt-0.5">
                  Attach a photo, PDF, sketch or CAD file. Maximum 20 MiB per file and 40 MiB per submission, including form data.
                </p>
                <div className="mt-3 max-w-sm mx-auto">
                  <Input
                    label="Choose Files or Photos"
                    name="drawings"
                    type="file"
                    accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.dwg,.dxf,.step,.stp"
                    multiple
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Your City / Area / Pincode"
                  name="location"
                  placeholder="e.g. Sirgitti, Bilaspur / Urla, Raipur"
                  required
                />
                <Input label="Expected Completion Date" name="expectedDeadline" type="date" required />
              </div>
            </Section>

            {/* Optional Advanced Details */}
            <details className="group rounded-xl border border-slate-200 bg-slate-50/40" open={hasPreFilledBudget}>
              <summary className="flex cursor-pointer list-none items-center justify-between p-4 font-semibold text-slate-900 hover:bg-slate-100/50">
                <div className="flex items-center gap-2">
                  <span>Additional Details &amp; Budget (Optional)</span>
                  {hasPreFilledBudget && (
                    <span className="rounded-full bg-[var(--ui-forest-soft)] px-2 py-0.5 text-[10px] font-bold text-[var(--ui-forest)]">
                      Estimate Attached
                    </span>
                  )}
                </div>
                <ChevronDown className="size-5 text-slate-400 transition-transform group-open:-rotate-180" />
              </summary>
              <div className="grid gap-5 border-t border-slate-200 bg-white p-4 sm:p-6 rounded-b-xl">
                <Input
                  label="Quantity / Number of Pieces"
                  name="quantity"
                  defaultValue={params.quantity || ""}
                  placeholder="e.g. 1 Unit / 10 Units / 50 sq.ft"
                />
                <Input
                  label="Approximate Budget (Optional)"
                  name="budgetRange"
                  defaultValue={params.budgetRange || ""}
                  placeholder="e.g. ₹20,000 – ₹50,000"
                />
                <Textarea
                  label="Paint / Finishing or Quality Details"
                  name="qualityExpectations"
                  placeholder="e.g. Red oxide primer + black enamel paint, or mirror polish for SS..."
                  rows={2}
                />
                <Textarea
                  label="Special Requirements (Optional)"
                  name="technicalRequirements"
                  placeholder="e.g. Need on-site installation, welding at my shop/house..."
                  rows={2}
                />
                <label className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                  <input
                    className="size-4 shrink-0 accent-[var(--ui-forest)]"
                    name="gstRequirement"
                    type="checkbox"
                    value="true"
                  />
                  GST tax invoice required (check if purchasing for a business)
                </label>
              </div>
            </details>

            {/* Safe trust banner */}
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
              <ShieldCheck className="size-5 shrink-0 text-[var(--ui-forest)]" />
              <span>
                <strong>Your contact information stays protected.</strong> Only suitable workshops are considered for your specific work and city. No open directory blast.
              </span>
            </div>
          </div>
        </ManagedRFQForm>
      </Card>
    </CustomerLayout>
  );
}
