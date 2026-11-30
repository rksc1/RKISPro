import Image from "next/image";
﻿import Link from "next/link";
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
              <p className={styles.intro}>Send a drawing, sketch or site photo. We’ll work through the specifications with you, match the job to a local workshop and inspect the work before dispatch.</p>
              <div className={styles.actions}>
                <Link className={styles.primary} href="/customer/request/new">Request a quote <ArrowRight size={18} /></Link>
                <Link href="/vendor/register">Register a workshop <ArrowUpRight size={16} /></Link>
              </div>
            </div>
            <div className={styles.visual}><figure className={styles.photo}><Image src="/images/workshop-lathe.jpg" width={1400} height={946} priority alt="Manual lathe, metal stock and machining swarf in a workshop" /><figcaption>Illustrative workshop photograph / <a href="https://unsplash.com/photos/bFAhAcnJa_Y">Unsplash</a></figcaption></figure><figure className={styles.sheet} aria-label="Illustrative workshop drawing of a rectangular mounting plate with four fixing holes">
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
        </div>
      </main>
      <FooterSection />
    </>
  );
}
