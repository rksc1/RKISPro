import type { ReactNode } from "react";
import { Sidebar, type SidebarLink } from "@/components/ui/Sidebar";
import { NotificationBell } from "@/components/ui/NotificationBell";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import type { Role } from "@/types/auth";

export async function PortalShell({
  title,
  sidebarTitle,
  role,
  userId,
  links,
  showNotifications = true,
  children,
}: {
  title: string;
  sidebarTitle: string;
  role: Role;
  userId: string;
  links: SidebarLink[];
  showNotifications?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="min-h-screen lg:flex bg-surface-muted text-foreground"
    >
      <Sidebar title={sidebarTitle} links={links} />

      <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">
        <div className="mx-auto grid max-w-6xl gap-6">
          {/* Page header */}
          <div
            className="flex items-center justify-between gap-4 rounded-2xl px-5 py-4 bg-surface border border-edge shadow-sm"
          >
            <div>
              <h1 className="font-display break-words text-2xl font-bold text-slate-900">{title}</h1>
              <p className="mt-0.5 text-xs text-slate-500 uppercase tracking-widest">
                RKISPro Dashboard
              </p>
            </div>
            {showNotifications && <NotificationBell role={role} userId={userId} />}
          </div>

          {children}
        </div>
      </main>

      <MobileBottomNav role={role} />
    </div>
  );
}
