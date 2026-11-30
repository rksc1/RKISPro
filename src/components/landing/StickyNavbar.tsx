import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import styles from "./PublicShell.module.css";

const links = [
  { href: "/services", label: "Capabilities" },
  { href: "/about", label: "How we work" },
  { href: "/vendor/register", label: "For workshops" },
  { href: "/contact", label: "Contact" }
];

export function StickyNavbar() {
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Logo priority size="md" variant="dark" />
        <nav aria-label="Main navigation" className={styles.desktop}>
          {links.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
        </nav>
        <div className={styles.actions}>
          <Link className={styles.signIn} href="/auth?mode=login">Sign in</Link>
          <Link className={styles.quote} href="/customer/request/new">Request a quote</Link>
          <details className={styles.menu}>
            <summary>Menu</summary>
            <nav aria-label="Mobile navigation">
              {links.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
              <Link href="/auth?mode=login">Sign in</Link>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
