"use client";

import Link from "next/link";
import { Bell, ClipboardList, MessageCircle, ShoppingBag, Users, type LucideIcon } from "lucide-react";
import { data, useQuery, type NotificationKind } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

const ICONS: Record<NotificationKind, { icon: LucideIcon; bg: string }> = {
  task: { icon: ClipboardList, bg: "bg-orange-100" },
  chat: { icon: MessageCircle, bg: "bg-sky-100" },
  market: { icon: ShoppingBag, bg: "bg-sun-100" },
  activity: { icon: Users, bg: "bg-grass-100" },
  system: { icon: Bell, bg: "bg-cream-deep" },
};

export function NotificationsScreen() {
  const { data: notes, loading } = useQuery("notifications", () => data.listNotifications());
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  return (
    <>
      <TopBar
        title="แจ้งเตือน"
        hideBack
        right={
          unread ? (
            <Button variant="ghost" size="sm" onClick={() => data.markAllNotificationsRead()}>
              อ่านทั้งหมด
            </Button>
          ) : null
        }
      />
      <div className="px-4">
        {loading && !notes ? (
          <ListSkeleton rows={4} />
        ) : notes && notes.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {notes.map((n) => {
              const meta = ICONS[n.kind];
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 outline-none",
                      n.read ? "border-line bg-white" : "border-orange-100 bg-orange-50",
                    )}
                  >
                    <span className={cn("grid size-11 shrink-0 place-items-center rounded-full border border-line", meta.bg)}>
                      <meta.icon className="size-5 text-ink" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <span className={cn("text-ink", n.read ? "font-semibold" : "font-bold")}>{n.title}</span>
                        <span className="shrink-0 text-xs text-ink-muted">{timeAgo(n.at)}</span>
                      </span>
                      <span className="block text-sm text-ink-soft">{n.body}</span>
                    </span>
                    {!n.read ? (
                      <span className="mt-2 size-2.5 shrink-0 rounded-full bg-red-600">
                        <span className="sr-only">ยังไม่อ่าน</span>
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState goose="empty" title="ยังไม่มีแจ้งเตือน" description="อัปเดตงานและข้อความใหม่จะมาที่นี่" />
        )}
      </div>
    </>
  );
}
