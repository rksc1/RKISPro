"use client";

import Link from "next/link";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/ui/Logo";
import { LogOut } from "lucide-react";

export type SidebarLink = {
  href: string;
  label: string;
  icon?: React.ReactNode;
};

export function Sidebar({
  title,
  links,
  wide = false,
}: {
  title: string;
  links: SidebarLink[];
  wide?: boolean;
}) {
  const pathname = usePathname();
  const mobileMenu = useRef<HTMLDetailsElement>(null);
  const active = links.filter(({ href }) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const current = (href: string) => active === href ? (pathname === href ? "page" : "location") : undefined;
  function closeMenu() {
    if (mobileMenu.current) mobileMenu.current.open = false;
  }

  function navigation(mobile: boolean) {
    return (
      <nav aria-label={mobile ? "Portal menu" : "Portal navigation"} className="grid gap-1 px-3 py-3">
        {links.map((link) => (
          <Link key={link.href} href={link.href} aria-current={current(link.href)}
            className="portal-nav-link flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium"
            onClick={mobile ? closeMenu : undefined}>
            {link.icon && <span aria-hidden="true" className="size-4">{link.icon}</span>}
            {link.label}
          </Link>
        ))}
        <form action="/api/auth/logout" method="post" className="mt-2 border-t border-edge pt-2">
          <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-red-800 hover:bg-red-50">
            <LogOut aria-hidden="true" className="size-4" />
            Sign out
          </button>
        </form>
      </nav>
    );
  }

  return (
    <aside className={`portal-sidebar bg-surface lg:min-h-screen lg:shrink-0 lg:border-r ${wide ? "lg:w-64" : "lg:w-60"}`}>
      <div className="hidden lg:block">
        <div className="border-b border-edge px-5 py-5">
          <div className="grid gap-1.5">
            <Logo size="sm" variant="dark" className="w-fit" />
            <span className="portal-label">
              {title}
            </span>
          </div>
        </div>
        {navigation(false)}
      </div>

      <div className="relative grid grid-cols-[auto_1fr] items-center border-b border-edge px-4 lg:hidden">
        <Logo size="sm" variant="dark" />
        <details ref={mobileMenu} className="group min-w-0">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-end px-1">
            <span className="portal-label flex min-h-11 items-center gap-1.5 rounded-md border border-edge px-2">
              <span className="sr-only">{title} </span>
              Menu <span aria-hidden="true" className="group-open:rotate-180">▾</span>
            </span>
          </summary>
          <div className="absolute inset-x-0 top-full z-30 max-h-[65dvh] overflow-y-auto border-b border-edge bg-surface shadow-md">
            {navigation(true)}
          </div>
        </details>
      </div>
    </aside>
  );
}
