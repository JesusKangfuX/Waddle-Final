"use client";

import { usePathname } from "next/navigation";
import { notificationsForMode } from "@/lib/notification-mode";
import { BottomNav, SideRail } from "@/components/ui/bottom-nav";
import { data, useQuery } from "@/lib/data";
import { useModeThreads } from "@/features/chat/chat-screens";

/**
 * bottom bar ตามบทบาท + จำนวนที่ยังไม่อ่าน
 * ยังไม่เข้าสู่ระบบ: เมนูผู้เยี่ยมชม (ดูหน้าสาธารณะได้ หน้าอื่น RouteGate ชวนเข้าสู่ระบบ)
 */
/** บทบาท + จำนวนที่ยังไม่อ่าน สำหรับเมนูหลัก (ใช้ทั้งเมนูล่างและแถบซ้ายบนคอม) */
function useNavState() {
  const pathname = usePathname();
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  // ป้ายแชทนับเฉพาะห้องของโหมดที่ใช้อยู่ (ตรงกับรายการที่เห็นในหน้าแชท)
  const { unread: chatUnread } = useModeThreads();
  const { data: notes } = useQuery("notifications", () => data.listNotifications());
  // เมนูตามโหมดที่ใช้อยู่จริง (P-04): หน้า /ant · /shop ใช้เมนูของโหมดนั้นเฉพาะเมื่ออยู่โหมดนั้นแล้ว
  // อยู่โหมดอื่น (หน้านั้นขึ้น "สลับเป็นโหมดรับงาน") → เมนูยังเป็นของโหมดเดิม · ยังโหลด session ไม่เสร็จ = เดาจากหน้า
  const pathRole = pathname.startsWith("/ant") ? "ant" : pathname.startsWith("/shop") ? "shop" : null;
  const role = pathname === "/" ? "user" : !session ? (pathRole ?? "user") : pathRole && session.role === pathRole ? pathRole : (session.role ?? "user");
  const { data: jobs } = useQuery(role === "ant" || role === "shop" ? "my-jobs" : null, () => data.listMyJobs());
  const { data: shop } = useQuery(role === "ant" || role === "shop" ? "my-shop" : null, () => data.getMyShop());
  return {
    session,
    role,
    guest: session ? !session.loggedIn : false,
    badges: {
      // งานที่รอฉันทำต่อ: รอจ่ายเงิน · ของมาส่งแล้ว/งานส่งแล้วรอตรวจ
      tasks: tasks?.filter((t) => t.status === "awaiting_payment" || t.status === "delivered").length ?? 0,
      // โหมดรับงาน: งานที่ถึงตาฉัน (ลูกค้าจ่ายแล้ว · กำลังทำ) ไม่นับออเดอร์ร้าน
      jobs: jobs?.filter((t) => (t.status === "paid" || t.status === "in_progress") && !(shop && t.storeId === shop.id)).length ?? 0,
      // โหมดร้านค้า: ออเดอร์ที่จ่ายแล้วรอร้านเตรียมของ
      orders: jobs?.filter((t) => t.status === "paid" && shop && t.storeId === shop.id).length ?? 0,
      chat: chatUnread,
      notifications: notificationsForMode(notes, role)?.filter((n) => !n.read).length ?? 0,
    },
  } as const;
}

export function TabShell() {
  const { role, guest, badges } = useNavState();
  return <BottomNav role={role} guest={guest} badges={badges} />;
}

/**
 * หน้า flow (ร้าน ตลาด ฟอร์ม รายละเอียด): บนคอมมีแถบเมนูซ้ายเหมือนหน้าแท็บ (D-135) · มือถือ/iPad ไม่มี (ใช้ปุ่มย้อนกลับเหมือนเดิม)
 * ยังโหลดสถานะไม่เสร็จ = ยังไม่แสดง (กันแถบกะพริบ)
 */
export function FlowRail() {
  const pathname = usePathname();
  const { session, role, guest, badges } = useNavState();
  if (!session) return null;
  return (
    <>
      <SideRail role={role} guest={guest} badges={badges} />
      {WIDE_FLOW_ROUTES.includes(pathname) ? <span data-wide-page hidden /> : null}
    </>
  );
}

/** หน้า flow ที่เป็นตารางการ์ด → บนคอมใช้เต็มความกว้าง (หน้าอื่นกว้างสุด 1040px ให้อ่านง่าย) */
const WIDE_FLOW_ROUTES = ["/food", "/market", "/freelance", "/favorites", "/services", "/campus"];
