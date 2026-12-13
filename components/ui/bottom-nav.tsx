"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, House, LayoutDashboard, LogIn, MessageCircle, PackageCheck, Search, Store, UserRound, Wallet, type LucideIcon } from "lucide-react";
import type { Role } from "@/lib/data/types";
import { cn } from "@/lib/utils";
import { WaddleMark } from "@/components/ui/logo";

type NavItem = { href: string; label: string; icon: LucideIcon; badgeKey?: "chat" | "notifications" | "tasks" | "jobs" | "orders"; primary?: boolean };

const USER_ITEMS: NavItem[] = [
  { href: "/", label: "หน้าแรก", icon: House },
  { href: "/tasks", label: "งานของฉัน", icon: ClipboardList, badgeKey: "tasks" },
  { href: "/finance", label: "การเงิน", icon: Wallet },
  { href: "/chat", label: "แชท", icon: MessageCircle, badgeKey: "chat" },
  { href: "/profile", label: "ฉัน", icon: UserRound },
];

/** โหมดรับงาน: หน้าหลักบอกว่าต้องทำอะไรต่อ · งานของฉัน · บริการฟรีแลนซ์ของฉัน · แชท · ฉัน */
const ANT_ITEMS: NavItem[] = [
  { href: "/ant", label: "หน้าหลัก", icon: LayoutDashboard },
  { href: "/ant/jobs", label: "งานที่รับ", icon: PackageCheck, badgeKey: "jobs" },
  { href: "/ant/wallet", label: "รายได้", icon: Wallet },
  { href: "/chat", label: "แชท", icon: MessageCircle, badgeKey: "chat" },
  { href: "/profile", label: "ฉัน", icon: UserRound },
];

/** โหมดร้านค้า: ร้านของฉัน (ออเดอร์/สินค้า/จัดหน้าร้าน) · การเงินร้าน · แชท · ฉัน */
const SHOP_ITEMS: NavItem[] = [
  { href: "/shop/manage", label: "ร้านของฉัน", icon: Store },
  { href: "/shop/orders", label: "ออเดอร์", icon: ClipboardList, badgeKey: "orders" },
  { href: "/finance", label: "การเงิน", icon: Wallet },
  { href: "/chat", label: "แชท", icon: MessageCircle, badgeKey: "chat" },
  { href: "/profile", label: "ฉัน", icon: UserRound },
];

/** ยังไม่เข้าสู่ระบบ */
const GUEST_ITEMS: NavItem[] = [
  { href: "/", label: "หน้าแรก", icon: House },
  { href: "/freelance", label: "ฟรีแลนซ์", icon: Search },
  { href: "/market", label: "ตลาด", icon: Store },
  { href: "/login", label: "เข้าสู่ระบบ", icon: LogIn },
];

function isActive(pathname: string, href: string) {
  if (href === "/" || href === "/ant" || href === "/freelance") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** แถบเมนูล่างมินิมอล — แท็บกลาง "การเงิน" = ค่าใช้จ่าย/รายได้ (D-115) · เริ่มจ้าง/ฝากได้จากหน้าแรก */
export function BottomNav({
  role,
  guest = false,
  badges = {},
  withRail = true,
}: {
  role: Role;
  /** ยังไม่เข้าสู่ระบบ */
  guest?: boolean;
  badges?: Partial<Record<"chat" | "notifications" | "tasks" | "jobs" | "orders", number>>;
  /** แถบซ้ายบนคอม (ปิดเมื่อหน้านั้นมีแถบจาก FlowRail อยู่แล้ว) */
  withRail?: boolean;
}) {
  const pathname = usePathname();
  const items = guest ? GUEST_ITEMS : role === "ant" ? ANT_ITEMS : role === "shop" ? SHOP_ITEMS : USER_ITEMS;
  const activeColor = role === "ant" ? "text-grass-700" : "text-orange-600";
  const label = role === "ant" ? "เมนูหลักโหมดรับงาน" : role === "shop" ? "เมนูหลักโหมดร้านค้า" : "เมนูหลัก";
  return (
    <>
    {withRail ? <SideRail role={role} guest={guest} badges={badges} /> : null}
    <nav
      aria-label={label}
      className={cn(
        "frame-fixed fixed bottom-0 z-40 rounded-t-[26px] lg:hidden bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_30px_-18px_rgb(31_42_74/0.28)] backdrop-blur",
        role === "ant" && "border-t border-grass-500/40",
      )}
    >
      <ul className="flex h-16 items-stretch justify-between px-2">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
          return (
            <li key={item.href} className="flex flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="group flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl pt-1 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/40"
              >
                {/* แท็บที่เลือก = เม็ดพื้นสีหลังไอคอน + ตัวหนา (คนตาบอดสีแยกได้ ไม่พึ่งสีอย่างเดียว · D-062) */}
                <span className={cn("relative grid h-8 w-14 place-items-center rounded-full transition-colors", active && (role === "ant" ? "bg-grass-100" : "bg-orange-100"))}>
                  <Icon className={cn("size-6 transition-colors", active ? activeColor : "text-ink-muted group-hover:text-ink")} strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                  {count > 0 ? (
                    <span className="absolute -top-1 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                      {count > 9 ? "9+" : count}
                      <span className="sr-only"> รายการใหม่</span>
                    </span>
                  ) : null}
                </span>
                <span className={cn("text-[11px] leading-tight", active ? "font-semibold text-ink" : "text-ink-muted")}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    </>
  );
}

/**
 * คอม (≥1024px): เมนูหลักเป็นแถบซ้ายแทนเมนูล่าง (D-134)
 * data-app-rail = ให้ CSS ขยายกรอบแอปเป็น 1120px และเว้นที่ด้านซ้าย (ดู globals.css) · จอเล็กกว่านี้ซ่อนไว้
 */
export function SideRail({
  role,
  guest = false,
  badges = {},
}: {
  role: Role;
  guest?: boolean;
  badges?: Partial<Record<"chat" | "notifications" | "tasks" | "jobs" | "orders", number>>;
}) {
  const pathname = usePathname();
  const items = guest ? GUEST_ITEMS : role === "ant" ? ANT_ITEMS : role === "shop" ? SHOP_ITEMS : USER_ITEMS;
  const label = role === "ant" ? "เมนูหลักโหมดรับงาน" : role === "shop" ? "เมนูหลักโหมดร้านค้า" : "เมนูหลัก";
  const ant = role === "ant";
  return (
    <nav data-app-rail aria-label={label} className="app-rail fixed inset-y-0 z-40 hidden flex-col gap-1 border-r border-line bg-white px-3 pb-6 pt-5 lg:flex">
      <Link href={ant ? "/ant" : role === "shop" ? "/shop/manage" : "/"} className="mb-4 flex items-center gap-2.5 rounded-2xl px-2 py-1 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
        <WaddleMark className="size-10" />
        <span className="text-xl font-bold text-ink">Waddle</span>
      </Link>
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex h-12 items-center gap-3 rounded-2xl px-3 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-orange-500/40",
                  active ? (ant ? "bg-grass-100" : "bg-orange-100") : "hover:bg-cream-deep",
                )}
              >
                <Icon className={cn("size-[22px] shrink-0", active ? (ant ? "text-grass-700" : "text-orange-600") : "text-ink-muted group-hover:text-ink")} strokeWidth={active ? 2.3 : 1.9} aria-hidden />
                <span className={cn("flex-1 text-[15px]", active ? "font-semibold text-ink" : "text-ink-soft")}>{item.label}</span>
                {count > 0 ? (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-bold leading-none text-white">
                    {count > 9 ? "9+" : count}
                    <span className="sr-only"> รายการใหม่</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
