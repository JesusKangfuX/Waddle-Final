"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BottomNav } from "@/components/ui/bottom-nav";
import { data, useQuery } from "@/lib/data";

/** bottom bar ตามบทบาท + จำนวนที่ยังไม่อ่าน; ถ้าออกจากระบบแล้วพาไปหน้าต้อนรับ */
export function TabShell() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const { data: notes } = useQuery("notifications", () => data.listNotifications());

  useEffect(() => {
    if (session && !session.loggedIn) router.replace("/welcome");
  }, [session, router]);

  return (
    <BottomNav
      role={pathname.startsWith("/ant") ? "ant" : pathname === "/" ? "user" : (session?.role ?? "user")}
      badges={{
        chat: threads?.reduce((s, t) => s + t.unread, 0) ?? 0,
        notifications: notes?.filter((n) => !n.read).length ?? 0,
      }}
    />
  );
}
