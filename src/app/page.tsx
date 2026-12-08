import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { StickyNavbar } from "@/components/landing/StickyNavbar";
import { FooterSection } from "@/components/landing/FooterSection";
import { HeroSourcingWidget } from "@/components/landing/HeroSourcingWidget";
import styles from "./home.module.css";

const services = [
  ["Structural fabrication", "Frames, platforms, sheds and stairs"],
  ["Machined spares", "Shafts, bushes, flanges and replacement parts"],
  ["Sheet metal work", "Enclosures, guards, brackets and panels"],
  ["Repair and maintenance", "Site welding, equipment repairs and shutdown work"]
];

export default function HomePage() {
  return (
    <>
      <StickyNavbar />
      <main className={styles.home}>
        <div className={styles.shell}>
          <section className={styles.hero}>
            <div>
              <p className={styles.region}>Bilaspur &amp; Raipur, Chhattisgarh</p>
              <h1>Fabrication from your drawings.</h1>
              <p className={styles.intro}>Send a drawing, sketch or site photo. We&apos;ll work through the specifications with you, match the job to a suitable local workshop and inspect the work before dispatch.</p>
              <div className={styles.actions}>
                <Link className={styles.primary} href="/customer/request/new">Request a quote <ArrowRight size={18} /></Link>
                <Link href="/vendor/register">Register a workshop <ArrowUpRight size={16} /></Link>
              </div>
              <p className={styles.signInNote}>Sign in or create a buyer account to submit an enquiry.</p>
            </div>
            <div className={styles.visual}><figure className={styles.photo}><Image src="/images/workshop-lathe.jpg" width={1400} height={946} priority alt="Manual lathe, metal stock and machining swarf in a workshop" /></figure><figure className={styles.sheet} aria-label="Illustrative workshop drawing of a rectangular mounting plate with four fixing holes">
              <div className={styles.plot} aria-hidden="true">
                <div className={styles.part}>
                  <span className={styles.width}>160</span><span className={styles.height}>90</span>
                  <i /><i /><i /><i />
                </div>
              </div>
              <figcaption><strong>Mounting plate</strong><span>Sample drawing · mm</span></figcaption>
            </figure></div>
          </section>
          <section className={styles.section} aria-labelledby="work-title">
            <div><h2 id="work-title">What do you need made?</h2><p>Choose a starting point for your enquiry.</p></div>
            <div>{services.map(([name, examples]) => <Link className={styles.row} key={name} href={"/customer/request/new?projectTitle=" + encodeURIComponent(name)}>
              <div><h3>{name}</h3><p>{examples}</p></div><ArrowUpRight size={21} />
            </Link>)}
            <details className={styles.planner}><summary>Build a more detailed request</summary><HeroSourcingWidget /></details></div>
          </section>
          <section className={styles.section} aria-labelledby="qc-title">
            <div><h2 id="qc-title">What gets inspected?</h2><p>Three physical checks during fabrication.</p></div>
            <dl className={styles.checks}>
              <div><dt>Before cutting</dt><dd>Check the material grade, heat number and mill test certificate against the job specification.</dd></div>
              <div><dt>Before painting</dt><dd>Inspect welds and fit-up while the joints are still visible.</dd></div>
              <div><dt>Before dispatch</dt><dd>Measure the finished part against the drawing and record the release.</dd></div>
            </dl>
          </section>
          <section className={`${styles.section} ${styles.workflow}`} aria-labelledby="workflow-title">
            <div><h2 id="workflow-title">A managed path from drawing to dispatch.</h2><p>Every requirement follows a clear operational handoff.</p></div>
            <ol className={styles.steps}>
              <li><span>01</span><div><h3>Share the requirement</h3><p>Upload a PDF, sketch, mobile photo or CAD file with the material, quantity and delivery context.</p></div></li>
              <li><span>02</span><div><h3>Match the workshop</h3><p>We shortlist suitable approved workshops by capability, location and job-fit information.</p></div></li>
              <li><span>03</span><div><h3>Inspect and release</h3><p>Material, weld/fit-up and final dimensional evidence are recorded before dispatch.</p></div></li>
            </ol>
          </section>
          <section className={styles.trust} aria-label="RKISPro operating standards">
            <div><strong>Physical workshop audits</strong><span>Capability and approval information is reviewed before matching.</span></div>
            <div><strong>NDA-aware file handling</strong><span>Share only the drawings and documents required for the assigned work.</span></div>
            <div><strong>Three-gate QC</strong><span>Material, process and final release checks stay visible in the job record.</span></div>
          </section>
        </div>
      </main>
      <FooterSection />
    </>
  );
}
