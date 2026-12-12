"use client";

import Link from "next/link";
import { notificationsForMode } from "@/lib/notification-mode";
import { useState } from "react";
import { ArtGlyph, ArtTile } from "@/components/ui/task-art";
import { data, useQuery, type NotificationKind } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

/**
 * ไอคอนตามเหตุการณ์ (เดิมงานทุกอย่างเป็น 📋 เหมือนกันหมด ดูไม่ออกว่าเรื่องอะไร) · ไม่ตรงคำไหน = ไอคอนของหมวด
 * ใช้ได้เฉพาะอีโมจิที่มีภาพ 3D ใน lib/emoji3d.ts
 */
const EVENT_EMOJI: [RegExp, string][] = [
  [/^โพสต์/, "📋"], // "โพสต์งานแล้ว รอคนเสนอราคา" — มีคำว่าเสนอแต่ไม่ใช่ข้อเสนอ
  [/จ่าย|ชำระ|โอน|เงิน|คืนเงิน/, "🧾"],
  [/เสนอ|ใบเสนอราคา|ข้อเสนอ/, "🏷"],
  [/ส่งของ|ส่งงาน|ถึงแล้ว|ได้รับของ/, "📦"],
  [/เริ่มงาน|กำลังไป|รับงาน/, "🛵"],
  [/รีวิว|ดาว/, "⭐"],
  [/ยกเลิก|ถอนตัว|หมดเวลา|ข้อพิพาท|ปัญหา/, "🛡"],
  [/ยืนยันตัวตน|บัตร/, "🪪"],
];
const iconOf = (n: { kind: NotificationKind; title: string }) => EVENT_EMOJI.find(([re]) => re.test(n.title))?.[1] ?? ICONS[n.kind].emoji;

const ICONS: Record<NotificationKind, { emoji: string; bg: string }> = {
  task: { emoji: "📋", bg: "bg-orange-100" },
  chat: { emoji: "💬", bg: "bg-sky-100" },
  market: { emoji: "🛍️", bg: "bg-sun-100" },
  activity: { emoji: "🤝", bg: "bg-grass-100" },
  system: { emoji: "🔔", bg: "bg-cream-deep" },
};

/** หมวดของแจ้งเตือน — "ทั้งหมด" รวมทุกอย่าง แล้วแยกดูทีละหมวดได้ (D-067) */
const CATEGORIES: { key: NotificationKind; label: string }[] = [
  { key: "task", label: "งาน" },
  { key: "chat", label: "แชท" },
  { key: "market", label: "ตลาด" },
  { key: "activity", label: "กิจกรรม" },
  { key: "system", label: "ระบบ" },
];

export function NotificationsScreen() {
  const { data: all, loading } = useQuery("notifications", () => data.listNotifications());
  const { data: session } = useQuery("session", () => data.getSession());
  // แยกตามโหมดที่ใช้อยู่ (B-42)
  const notes = notificationsForMode(all, session?.role);
  const [cat, setCat] = useState<NotificationKind | "all">("all");
  const unread = notes?.filter((n) => !n.read).length ?? 0;
  const cats = CATEGORIES.filter((c) => notes?.some((n) => n.kind === c.key));
  const shown = (notes ?? []).filter((n) => cat === "all" || n.kind === cat);
  const unreadOf = (k: NotificationKind | "all") => (notes ?? []).filter((n) => !n.read && (k === "all" || n.kind === k)).length;
  const chipLabel = (label: string, k: NotificationKind | "all") => {
    const u = unreadOf(k);
    return (
      <>
        {label}
        {u ? <span className="ml-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white">{u}</span> : null}
      </>
    );
  };
  return (
    <>
      <TopBar
        title="แจ้งเตือน"
        right={
          unread ? (
            <Button variant="ghost" size="sm" onClick={() => data.markAllNotificationsRead()}>
              อ่านทั้งหมด
            </Button>
          ) : null
        }
      />
      <div className="flex flex-col gap-3 px-4">
        {cats.length > 1 ? (
          <div role="radiogroup" aria-label="หมวดแจ้งเตือน" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <Chip role="radio" selected={cat === "all"} onClick={() => setCat("all")} className="h-9 shrink-0 px-3.5">
              {chipLabel("ทั้งหมด", "all")}
            </Chip>
            {cats.map((c) => (
              <Chip
                key={c.key}
                role="radio"
                selected={cat === c.key}
                onClick={() => setCat(c.key)}
                icon={<ArtGlyph emoji={ICONS[c.key].emoji} />}
                className="h-9 shrink-0 px-3.5"
              >
                {chipLabel(c.label, c.key)}
              </Chip>
            ))}
          </div>
        ) : null}
        {loading && !notes ? (
          <ListSkeleton rows={4} />
        ) : shown.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {shown.map((n) => {
              const meta = ICONS[n.kind];
              return (
                <li key={n.id}>
                  <Link
                    href={n.href}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 outline-none",
                      n.read ? "border-line bg-white" : "border-ink/30 bg-orange-50",
                    )}
                  >
                    <ArtTile emoji={iconOf(n)} className={cn("rounded-full border border-line", meta.bg)} />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-ink", n.read ? "font-semibold" : "font-bold")}>{n.title}</span>
                      <span className="block text-sm text-ink-soft">{n.body}</span>
                      <span className="mt-0.5 block text-xs text-ink-muted">{timeAgo(n.at)}</span>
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
          <EmptyState goose="empty" title={cat === "all" ? "ยังไม่มีแจ้งเตือน" : "ไม่มีแจ้งเตือนในหมวดนี้"} description="อัปเดตงานและข้อความใหม่จะมาที่นี่" />
        )}
      </div>
    </>
  );
}
