import { StickyNavbar } from "@/components/landing/StickyNavbar";
import { FooterSection } from "@/components/landing/FooterSection";
import styles from "@/components/landing/PublicShell.module.css";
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
    <div className={styles.page}>
      <StickyNavbar />
      <main className={styles.container}>
        <section className={styles.hero}>
          <div className="max-w-3xl grid gap-4">
            <span className={styles.eyebrow}>
              Operations &amp; Engineering Support
            </span>
            <h1 className={styles.title}>
              Talk to Our Manufacturing Operations Desk.
            </h1>
            <p className="text-base leading-relaxed text-[var(--ui-paper-muted)]">
              Have an engineering drawing (CAD/STEP/PDF) that needs review, require a factory audit for your machine shop, or have an urgent plant breakdown? Share your requirement with the operations desk so we can confirm the next step.
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
            <div className="grid gap-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className={styles.panel + " p-5"}>
                  <div className="flex items-center gap-2 text-[var(--ui-forest)] text-xs font-bold">
                    <Clock className="size-4" />
                    <span>RFQ Review</span>
                  </div>
                  <p className="mt-2 text-xl font-black text-[var(--ui-paper-ink)]">Operations desk</p>
                  <p className="mt-0.5 text-sm text-[var(--ui-paper-muted)]">Engineering drawing and tolerance review</p>
                </div>

                <div className={styles.panel + " p-5"}>
                  <div className="flex items-center gap-2 text-[var(--ui-forest)] text-xs font-bold">
                    <PhoneCall className="size-4" />
                    <span>Site support</span>
                  </div>
                  <p className="mt-2 text-xl font-black text-[var(--ui-paper-ink)]">By review</p>
                  <p className="mt-0.5 text-sm text-[var(--ui-paper-muted)]">Availability and access are confirmed for each visit</p>
                </div>
              </div>

              <div className="border border-[var(--ui-paper-line)] bg-[var(--ui-forest-soft)] p-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[var(--ui-forest)] text-xs font-bold">
                    <MessageSquare className="size-4 text-[var(--ui-forest)]" />
                    <span>Email the operations desk</span>
                  </div>
                </div>
                <p className="mt-2 text-sm text-[var(--ui-paper-ink)] font-medium">
                  Share a short description of the work you need.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <a
                    href="mailto:procurement@rkispro.com"
                    className="onboarding-link inline-flex min-h-11 items-center gap-2 break-all text-sm"
                  >
                    <Mail className="size-3.5 text-[var(--ui-forest)]" />
                    <span>procurement@rkispro.com</span>
                  </a>
                </div>
              </div>

              <div>
                <p className="text-xs font-black uppercase tracking-wider text-[var(--ui-paper-muted)] mb-3">
                  Service corridors
                </p>
                <div className="grid gap-3">
                  {operationsDesks.map((d) => (
                    <div
                      key={d.hub}
                      className={styles.panel + " p-4 text-sm"}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                        <span>{d.hub}</span>
                        <span className={styles.eyebrow}>{d.city}</span>
                      </div>
                      <p className="mt-1 text-[var(--ui-paper-muted)]">{d.address}</p>
                      <p className="mt-1 text-sm text-[var(--ui-forest)] font-medium">Specialty: {d.focus}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={styles.panel + " onboarding p-4 sm:p-8"}
            >
              <div className="border-b border-[var(--ui-paper-line)] pb-4 mb-6">
                <span className={styles.eyebrow}>
                  Direct Requirement Inquiry
                </span>
                <h2 className={styles.heading}>
                  Submit Technical Scope
                </h2>
                <p className="mt-2 text-sm text-[var(--ui-paper-muted)]">
                  The operations desk will review your details and reply with the next step.
                </p>
              </div>

              <ContactForm />
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </div>
  );
}
