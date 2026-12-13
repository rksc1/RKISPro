import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import styles from "./PublicShell.module.css";

export function FooterSection() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerGrid}>
        <div>
          <Logo variant="light" size="md" />
          <p>Fabrication, machining and plant maintenance.<br />Coordinated in Bilaspur and Raipur.</p>
          <a href="mailto:support@rkispro.com">support@rkispro.com</a>
        </div>
        <nav aria-label="Buyer resources">
          <h2>For your next job</h2>
          <Link href="/customer/request/new">Request a quote</Link>
          <Link href="/services">Capabilities &amp; processes</Link>
          <Link href="/customer/vendors">Workshop directory</Link>
          <Link href="/customer/estimator">Cost estimator</Link>
        </nav>
        <nav aria-label="Company and workshop resources">
          <h2>Work with RKISPro</h2>
          <Link href="/vendor/register">Register a workshop</Link>
          <Link href="/about">How we work</Link>
          <Link href="/contact">Contact operations</Link>
          <Link href="/auth?mode=login">Portal sign-in</Link>
        </nav>
      </div>
      <div className={styles.legal}>
        <p>&copy; {new Date().getFullYear()} RKISPro Private Limited</p>
        <nav aria-label="Policies">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/cookies">Cookies</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/vendor-agreement">Vendor agreement</Link>
        </nav>
      </div>
    </footer>
  );
}
