"use client";

import { usePathname } from "next/navigation";
import { BottomNav } from "@/components/ui/bottom-nav";
import { data, useQuery } from "@/lib/data";

/**
 * bottom bar ตามบทบาท + จำนวนที่ยังไม่อ่าน
 * ยังไม่เข้าสู่ระบบ: เมนูผู้เยี่ยมชม (ดูหน้าสาธารณะได้ หน้าอื่น RouteGate ชวนเข้าสู่ระบบ)
 */
export function TabShell() {
  const pathname = usePathname();
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const { data: notes } = useQuery("notifications", () => data.listNotifications());

  return (
    <BottomNav
      role={pathname.startsWith("/ant") ? "ant" : pathname.startsWith("/shop") ? "shop" : pathname === "/" ? "user" : (session?.role ?? "user")}
      guest={session ? !session.loggedIn : false}
      badges={{
        // งานที่รอฉันทำต่อ: รอจ่ายเงิน · ของมาส่งแล้ว/งานส่งแล้วรอตรวจ
        tasks: tasks?.filter((t) => t.status === "awaiting_payment" || t.status === "delivered").length ?? 0,
        chat: threads?.reduce((s, t) => s + t.unread, 0) ?? 0,
        notifications: notes?.filter((n) => !n.read).length ?? 0,
      }}
    />
  );
}
