import { FooterSection } from "@/components/landing/FooterSection";
import { StickyNavbar } from "@/components/landing/StickyNavbar";
import styles from "@/components/landing/PublicShell.module.css";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.page}>
      <StickyNavbar />
      <main className={styles.container}>
        <article className={styles.policy}>{children}</article>
      </main>
      <FooterSection />
    </div>
  );
}
