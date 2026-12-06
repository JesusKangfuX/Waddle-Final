"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  House,
  MessageCircle,
  PackageCheck,
  Plus,
  Radar,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/data/types";
import { cn } from "@/lib/utils";

type NavItem = { href: string; label: string; icon: LucideIcon; badgeKey?: "chat" | "notifications"; primary?: boolean };

const USER_ITEMS: NavItem[] = [
  { href: "/", label: "หน้าแรก", icon: House },
  { href: "/tasks", label: "งานของฉัน", icon: ClipboardList },
  { href: "/request/new", label: "ฝาก", icon: Plus, primary: true },
  { href: "/chat", label: "แชท", icon: MessageCircle, badgeKey: "chat" },
  { href: "/profile", label: "ฉัน", icon: UserRound },
];

const ANT_ITEMS: NavItem[] = [
  { href: "/ant", label: "หางาน", icon: Radar },
  { href: "/ant/jobs", label: "งานที่รับ", icon: PackageCheck },
  { href: "/chat", label: "แชท", icon: MessageCircle, badgeKey: "chat" },
  { href: "/ant/wallet", label: "กระเป๋า", icon: Wallet },
  { href: "/profile", label: "ฉัน", icon: UserRound },
];

function isActive(pathname: string, href: string) {
  if (href === "/" || href === "/ant") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** แถบเมนูล่าง — ผู้ใช้มีปุ่ม "ฝาก" ตรงกลาง (โพสต์งานได้ทุกหน้า ไปฟอร์มฝากงานทันที) */
export function BottomNav({
  role,
  badges = {},
}: {
  role: Role;
  badges?: Partial<Record<"chat" | "notifications", number>>;
}) {
  const pathname = usePathname();
  const items = role === "ant" ? ANT_ITEMS : USER_ITEMS;
  const accent = role === "ant" ? "bg-grass-100" : "bg-orange-100";
  return (
    <>
      <nav
        aria-label={role === "ant" ? "เมนูหลักโหมดรับงาน" : "เมนูหลัก"}
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] rounded-t-[26px] border-t bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgb(31_42_74/0.25)] backdrop-blur",
          role === "ant" ? "border-grass-500/40" : "border-line",
        )}
      >
        <ul className="flex h-16 items-stretch justify-between px-2">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            const count = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
            if (item.primary) {
              return (
                <li key={item.href} className="flex flex-1 justify-center">
                  <Link
                    href={item.href}
                    aria-label="ฝากงาน — โพสต์ว่าต้องการอะไร"
                    className="press -mt-5 flex flex-col items-center gap-0.5 outline-none"
                  >
                    <span className="grid size-14 place-items-center rounded-full bg-orange-500 text-ink shadow-cta ring-4 ring-white">
                      <Icon className="size-7" strokeWidth={2.4} aria-hidden />
                    </span>
                    <span className="text-[11px] font-semibold leading-tight text-ink">{item.label}</span>
                  </Link>
                </li>
              );
            }
            return (
              <li key={item.href} className="flex flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className="group flex flex-1 flex-col items-center justify-center gap-0.5 rounded-xl outline-none"
                >
                  <span className={cn("relative grid h-8 w-12 place-items-center rounded-full transition-colors", active && cn(accent, "animate-bob"))}>
                    <Icon
                      className={cn("size-[22px] transition-colors", active ? "text-ink" : "text-ink-muted group-hover:text-ink")}
                      strokeWidth={active ? 2.5 : 2}
                      aria-hidden
                    />
                    {count > 0 ? (
                      <span className="absolute -right-0.5 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
                        {count > 9 ? "9+" : count}
                        <span className="sr-only"> รายการใหม่</span>
                      </span>
                    ) : null}
                  </span>
                  <span className={cn("text-[11px] leading-tight", active ? "font-bold text-ink" : "font-medium text-ink-muted")}>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

    </>
  );
}
