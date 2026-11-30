import { Header } from "@/components/ui/Header";
import { FooterSection } from "@/components/landing/FooterSection";
import { ContactForm } from "@/components/ui/ContactForm";
import {
  Mail,
  Clock,
  MessageSquare,
  PhoneCall,
} from "lucide-react";

const operationsDesks = [{hub:"Bilaspur service corridor",city:"Bilaspur, Chhattisgarh",address:"Sirgitti & Tifra",focus:"Fabrication, plant spares and maintenance"}, {hub:"Raipur service corridor",city:"Raipur, Chhattisgarh",address:"Urla, Bhanpuri & Siltara",focus:"Machining, sheet metal and structural fabrication"}];

export default function ContactPage() {
  return (
    <div className="bg-slate-50 min-h-screen">
      <Header />

      {/* Hero Section - Executive Navy Anchor */}
      <section
        className="relative overflow-hidden pt-16 pb-16 sm:pt-20 sm:pb-20 border-b border-slate-800 text-white"
        style={{
          background: "linear-gradient(180deg, #07131F 0%, #0B1D2F 60%, #0E243A 100%)",
        }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          aria-hidden="true"
          style={{
            backgroundImage:
              "linear-gradient(rgba(0,196,204,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(0,196,204,0.6) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
        />

        <div className="page-shell relative z-10">
          <div className="max-w-3xl grid gap-4">
            <span className="inline-flex items-center gap-1.5 w-fit rounded-full bg-teal-500/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-teal-300 border border-teal-500/30">
              Operations &amp; Engineering Support
            </span>
            <h1 className="font-display text-4xl font-extrabold leading-tight text-white sm:text-5xl">
              Talk to Our Manufacturing Operations Desk.
            </h1>
            <p className="text-base leading-relaxed text-slate-300">
              Have an engineering drawing (CAD/STEP/PDF) that needs review, require a factory audit for your machine shop, or have an urgent plant breakdown? Our engineers are on call.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Area - Light Slate */}
      <section className="page-shell py-12 sm:py-16">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
          {/* Left: Contact Info & Operational Hubs */}
          <div className="grid gap-6">
            {/* SLA & Direct Channel Strip */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-teal-600 text-xs font-bold">
                  <Clock className="size-4" />
                  <span>RFQ Review</span>
                </div>
                <p className="mt-2 text-xl font-black text-slate-900">Operations desk</p>
                <p className="text-xs text-slate-500 mt-0.5">Engineering drawing and tolerance review</p>
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-amber-600 text-xs font-bold">
                  <PhoneCall className="size-4" />
                  <span>Site support</span>
                </div>
                <p className="mt-2 text-xl font-black text-slate-900">By review</p>
                <p className="text-xs text-slate-500 mt-0.5">Availability and access are confirmed for each visit</p>
              </div>
            </div>

            {/* Direct WhatsApp Hotline */}
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                  <MessageSquare className="size-4 text-emerald-600" />
                  <span>Direct WhatsApp Operations Hotline</span>
                </div>
              </div>
              <p className="mt-2 text-sm text-slate-800 font-medium">
                Share a short requirement with the operations desk:
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a
                  href="mailto:procurement@rkispro.com?subject=RKISPro%20operations%20enquiry"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 min-h-[44px]"
                >
                  <MessageSquare className="size-4" />
                  <span>Email operations</span>
                </a>
                <a
                  href="mailto:procurement@rkispro.com"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-teal-700 min-h-[44px]"
                >
                  <Mail className="size-3.5 text-teal-600" />
                  <span>procurement@rkispro.com</span>
                </a>
              </div>
            </div>

            {/* Physical Desks */}
            <div>
              <p className="text-xs font-black uppercase tracking-wider text-slate-500 mb-3">
                Physical Operational Desks
              </p>
              <div className="grid gap-3">
                {operationsDesks.map((d) => (
                  <div
                    key={d.hub}
                    className="rounded-xl border border-slate-200/90 bg-white p-4 text-xs shadow-sm"
                  >
                    <div className="flex items-center justify-between text-slate-900 font-bold">
                      <span>{d.hub}</span>
                      <span className="text-teal-700 text-[11px] font-mono bg-teal-50 px-2 py-0.5 rounded border border-teal-200">{d.city}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{d.address}</p>
                    <p className="mt-1 text-[11px] text-teal-700 font-medium">Specialty: {d.focus}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Message Form */}
          <div
            className="rounded-3xl p-6 sm:p-8 border border-slate-200/90 bg-white shadow-md"
          >
            <div className="border-b border-slate-100 pb-4 mb-6">
              <span className="text-xs font-bold text-teal-700 uppercase tracking-wider">
                Direct Requirement Inquiry
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                Submit Technical Scope
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                The operations desk will review your details and reply with the next step.
              </p>
            </div>

            <ContactForm />
          </div>
        </div>
      </section>

      <FooterSection />
    </div>
  );
}
