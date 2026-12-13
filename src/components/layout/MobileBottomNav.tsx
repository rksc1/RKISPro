"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  CreditCard,
  FileText,
  Home,
  PlusCircle,
  Wrench
} from "lucide-react";
import type { SidebarLink } from "@/components/ui/Sidebar";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  highlight?: boolean;
};

const customerNav: NavItem[] = [
  { href: "/customer/dashboard", label: "Home", icon: Home },
  { href: "/customer/requests", label: "RFQs", icon: FileText },
  { href: "/customer/request/new", label: "Post Job", icon: PlusCircle, highlight: true },
  { href: "/customer/quick-bookings", label: "Visits", icon: Wrench },
  { href: "/customer/projects", label: "Projects", icon: Briefcase }
];

const vendorNav: NavItem[] = [
  { href: "/vendor/dashboard", label: "Home", icon: Home },
  { href: "/vendor/rfqs", label: "Bids & RFQs", icon: FileText },
  { href: "/vendor/quick-bookings", label: "Site Visits", icon: Wrench },
  { href: "/vendor/projects", label: "Projects", icon: Briefcase },
  { href: "/vendor/finance", label: "Earnings", icon: CreditCard }
];

export function MobileBottomNav({ role, links }: { role: "customer" | "vendor"; links: SidebarLink[] }) {
  const pathname = usePathname();
  const items = (role === "vendor" ? vendorNav : customerNav).filter(item =>
    links.some(link => link.href === item.href)
  );

  return (
    <nav
      aria-label="Portal shortcuts"
      className="member-shortcuts fixed inset-x-0 bottom-0 z-40 border-t bg-white px-2 pt-1 lg:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          const current = isActive ? (pathname === item.href ? "page" : "location") : undefined;

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current}
              className={`member-shortcut flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-md px-0.5 py-1 text-center text-xs leading-tight ${item.highlight ? "font-bold" : "font-medium"}`}
            >
              <Icon aria-hidden="true" className={`size-4 ${isActive ? "stroke-[2.5]" : ""}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
