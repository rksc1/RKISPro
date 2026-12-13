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
  const isMemberPortal = role === "customer" || role === "vendor";

  return (
    <div className={`portal-surface min-h-screen lg:flex ${isMemberPortal ? "member-portal" : "staff-portal"}`}>
      <Sidebar title={sidebarTitle} links={links} wide={!isMemberPortal} />

      <main className={`min-w-0 flex-1 break-words px-4 py-6 sm:px-6 lg:px-8 lg:pb-8 ${isMemberPortal ? "member-main" : "pb-8"}`}>
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5 sm:gap-6">
          <header className="portal-heading flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="font-display break-words text-xl font-bold sm:text-2xl">{title}</h1>
            </div>
            {showNotifications && (
              <div className="shrink-0"><NotificationBell role={role} userId={userId} /></div>
            )}
          </header>

          {children}
        </div>
      </main>

      {isMemberPortal && <MobileBottomNav role={role} links={links} />}
    </div>
  );
}
