import type { Role } from "@/types/auth";
import { Bell } from "lucide-react";
import { NotificationDropdown } from "@/components/ui/NotificationDropdown";
import { getUnreadNotificationCount, getUserNotifications } from "@/services/notification-service";

export async function NotificationBell({ role, userId }: { role: Role; userId: string }) {
  const [notifications, unreadCount] = await Promise.all([
    getUserNotifications({ userRole: role, userId, limit: 6 }),
    getUnreadNotificationCount(role, userId)
  ]);

  return (
    <details className="group relative">
      <summary className="flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-full border border-edge bg-surface text-lg shadow-sm transition hover:border-brand hover:text-brand">
        <Bell className="size-5" aria-hidden="true" />
        <span className="sr-only">{unreadCount > 0 ? `Open notifications, ${unreadCount} unread` : "Open notifications"}</span>
        {unreadCount > 0 ? (
          <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[var(--ui-forest)] px-1.5 py-0.5 text-center text-xs font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        ) : null}
      </summary>
      <NotificationDropdown notifications={notifications} role={role} />
    </details>
  );
}
