import Link from "next/link";
import { StickyNavbar } from "@/components/landing/StickyNavbar";
import { FooterSection } from "@/components/landing/FooterSection";
import styles from "@/components/landing/PublicShell.module.css";
import {
  ShieldCheck,
  Building2,
  FileCheck2,
  Lock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Factory,
  MapPin,
} from "lucide-react";

const comparisonPillars = [
  {
    problem: "20+ persistent telecaller spam calls within hours of posting on open directories.",
    solution: "Your engineering drawings are shared only with suitable, approved workshops under the applicable NDA and job terms.",
    icon: Lock,
  },
  {
    problem: "Zero verification of machine bed travel, crane ratings, or power backup—leading to unauthorized third-party subcontracts.",
    solution: "On-site physical factory audit of machine make, axis travels (X/Y/Z), lathe swing, and power sanctions.",
    icon: Building2,
  },
  {
    problem: "Buyers take 100% of scrap and dimensional error risks with unrecoverable upfront wire transfers.",
    solution: "Back-to-back purchase orders with payment terms and inspection requirements agreed before work starts.",
    icon: ShieldCheck,
  },
  {
    problem: "Unverified mill materials and missing MTCs cause premature structural failure and GST ITC credit blockages.",
    solution: "Primary mill steel traceability (Tata/SAIL/Jindal) with EN 10204 3.1 MTCs and documented material and invoice records.",
    icon: FileCheck2,
  },
];

const industrialClusters = [{name:"Bilaspur",hubs:"Sirgitti & Tifra",specialty:"Plant spares, structural fabrication and maintenance"}, {name:"Raipur",hubs:"Urla, Bhanpuri & Siltara",specialty:"Machining, sheet metal and commercial fabrication"}];

export default function AboutPage() {
  return (
    <div className={styles.page}>
      <StickyNavbar />
      <main className={styles.container}>
        <section className={styles.hero}>
          <div className="grid max-w-3xl gap-5">
            <p className={styles.eyebrow}>The RKISPro Operating System</p>
            <h1 className={styles.title}>Engineered for Trust. Built for Shop Floors.</h1>

            <p className="text-base sm:text-lg leading-relaxed text-[var(--ui-paper-muted)]">
              RKISPro is India&apos;s managed B2B industrial procurement marketplace. We replace unvetted phone directories, blind advance transfers, and scrap disputes with audited factory matching, agreed payment milestones and three physical quality gates.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link href="/customer/request/new" className="btn-primary">
                <span>Post Requirement (RFQ)</span>
                <ArrowRight className="size-4" />
              </Link>
              <Link
                href="/customer/vendors"
                className="btn-secondary"
              >
                <Factory className="size-4 text-[var(--ui-forest)]" />
                <span>Browse Audited Workshops</span>
              </Link>
            </div>
          </div>
        </section>

        <section className={styles.section}>
          <div className="max-w-3xl">
            <p className={styles.eyebrow}>The Procurement Problem</p>
            <h2 className={styles.heading}>
              Why Traditional B2B Directories Fail Indian Factories
            </h2>
            <p className="mt-2 text-sm sm:text-base text-[var(--ui-paper-muted)] leading-relaxed">
              Open directories are lead brokers that prioritize whoever pays for top ad banners. Engineering procurement requires technical verification, drawing confidentiality, and payment security.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2">
            {comparisonPillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.problem}
                  className={styles.panel + " p-5 sm:p-6"}
                >
                  <div>
                    <div className="border-b border-[var(--ui-paper-line)] pb-4">
                      <div className="flex size-9 items-center justify-center rounded-lg bg-[var(--ui-forest-soft)] border border-[var(--ui-paper-line)] text-[var(--ui-forest)]">
                        <Icon className="size-4" />
                      </div>
                    </div>

                    <div className="mt-4 flex items-start gap-3">
                      <div className="rounded-full bg-rose-50 p-1 text-rose-600 shrink-0 mt-0.5 border border-rose-100">
                        <AlertTriangle className="size-3.5" />
                      </div>
                      <p className="text-sm text-[var(--ui-paper-muted)] leading-relaxed">
                        <strong className="text-rose-700 block mb-0.5 font-semibold">Traditional Directory:</strong>
                        {pillar.problem}
                      </p>
                    </div>

                    <div className="mt-4 flex items-start gap-3 pt-3 border-t border-[var(--ui-paper-line)]">
                      <div className="rounded-full bg-[var(--ui-forest-soft)] p-1 text-[var(--ui-forest)] shrink-0 mt-0.5 border border-[var(--ui-paper-line)]">
                        <CheckCircle2 className="size-3.5" />
                      </div>
                      <p className="text-sm text-[var(--ui-paper-ink)] leading-relaxed">
                        <strong className="text-[var(--ui-forest)] block mb-0.5 font-semibold">RKISPro Operating Standard:</strong>
                        {pillar.solution}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className={styles.section}>
          <div className="flex flex-wrap items-end justify-between gap-6 pb-6 border-b border-[var(--ui-paper-line)]">
            <div>
              <p className={styles.eyebrow}>Industrial Footprint</p>
              <h2 className={styles.heading}>
                A focused launch corridor for industrial work
              </h2>
              <p className="mt-2 text-sm text-[var(--ui-paper-muted)]">
                We are starting with the Bilaspur and Raipur industrial belts, then expanding only after the local operating model is proven.
              </p>
            </div>

            <Link
              href="/customer/vendors"
              className="btn-secondary"
            >
              <MapPin className="size-4 text-[var(--ui-forest)]" />
              <span>Search Workshops by City Cluster</span>
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {industrialClusters.map((cluster) => (
              <div
                key={cluster.name}
                className={styles.panel + " p-5"}
              >
                <div className="flex items-center gap-2 text-[var(--ui-forest)] text-xs font-bold">
                  <MapPin className="size-3.5" />
                  <span>{cluster.name}</span>
                </div>
                <p className="mt-2 text-sm font-bold text-[var(--ui-paper-ink)]">
                  {cluster.hubs}
                </p>
                <p className="mt-2 text-sm text-[var(--ui-paper-muted)] leading-relaxed border-t border-[var(--ui-paper-line)] pt-2">
                  {cluster.specialty}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <div className="bg-[var(--ui-forest-soft)] p-5 sm:p-8">
            <div className="max-w-2xl">
              <span className={styles.eyebrow}>
                Quality Commitment
              </span>
              <h2 className={styles.heading}>
                Every work order follows a visible quality path
              </h2>
              <p className="mt-3 text-sm text-[var(--ui-paper-muted)] leading-relaxed">
                When you post an industrial requirement, the RKISPro operations desk reviews tolerances, clarifies material specifications, coordinates workshop evidence and records quality sign-offs before the next payment decision.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className={styles.panel + " p-4"}>
                <span className="font-mono text-xs font-bold text-[var(--ui-forest)]">Gate 01</span>
                <h3 className="mt-2 text-sm font-bold text-[var(--ui-paper-ink)]">Raw Material MTC</h3>
                <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Traceability to primary mill heat numbers.</p>
              </div>
              <div className={styles.panel + " p-4"}>
                <span className="font-mono text-xs font-bold text-[var(--ui-forest)]">Gate 02</span>
                <h3 className="mt-2 text-sm font-bold text-[var(--ui-paper-ink)]">Weld and fit-up</h3>
                <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Review visible joints and fit-up before primer or paint.</p>
              </div>
              <div className={styles.panel + " p-4"}>
                <span className="font-mono text-xs font-bold text-[var(--ui-forest)]">Gate 03</span>
                <h3 className="mt-2 text-sm font-bold text-[var(--ui-paper-ink)]">Final dimensional release</h3>
                <p className="mt-1 text-xs text-[var(--ui-paper-muted)]">Record finished measurements and dispatch evidence.</p>
              </div>
            </div>
          </div>
        </section>
      </main>
      <FooterSection />
    </div>
  );
}
