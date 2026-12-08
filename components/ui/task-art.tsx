"use client";

import { data, useQuery, type Task } from "@/lib/data";
import { taskEmoji } from "@/lib/campus";
import { ArtIcon } from "@/components/ui/art-icon";
import { cn } from "@/lib/utils";
import { emoji3d } from "@/lib/emoji3d";

/**
 * ภาพวัตถุ 3D ของงานแต่ละใบ (D-059) — ใช้แบบเดียวกับเมนูงานในมอ/ฟรีแลนซ์
 * งานในมอ = ตามประเภทงาน · งานฟรีแลนซ์ = ตามหมวดของบริการ (ไม่รู้หมวด = กระเป๋างาน)
 */
export function useTaskEmoji() {
  const { data: gigs } = useQuery("gigs:all:", () => data.listGigs({ category: "all" }));
  return (t: Pick<Task, "kind" | "requestCategory" | "freelance">) =>
    taskEmoji(t, t.kind === "freelance" ? gigs?.find((g) => g.id === t.freelance?.gigId)?.category : undefined);
}

/** กล่องภาพวัตถุข้างชื่องาน/หัวการ์ด (แทนไอคอนเส้นในกล่องสี · D-060) */
export function ArtTile({ emoji, muted = false, className, artClassName }: { emoji: string; muted?: boolean; className?: string; artClassName?: string }) {
  return (
    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-2xl bg-cream", className)}>
      <ArtIcon emoji={emoji} muted={muted} className={cn("size-8", artClassName)} />
    </span>
  );
}

/** ภาพวัตถุขนาดเล็กในเม็ดตัวกรอง/บรรทัดข้อความ (เป็นตัวอักษร ไม่ใช่ svg จึงไม่โดนกฎขนาด svg ของ Chip) */
export function ArtGlyph({ emoji, muted = false, className }: { emoji: string; muted?: boolean; className?: string }) {
  const src = emoji3d(emoji);
  return (
    <span aria-hidden className={cn("inline-grid shrink-0 place-items-center text-[17px] leading-none", muted && "art-muted", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- ไอคอนเล็ก 128px ใน public/emoji3d */}
      {src ? <img src={src} alt="" draggable={false} decoding="async" className="size-[1.2em] object-contain" /> : emoji}
    </span>
  );
}

/**
 * ดาวคะแนนรีวิวแบบอิโมจิ 3D (D-113) — แทนไอคอนเส้นสีเหลือง
 * on=false → ดาวสีเทา (ยังไม่ได้ให้คะแนน) · size = ขนาดตัวอักษรรอบข้าง (ใช้ className ปรับได้ เช่น text-[28px])
 */
export function StarGlyph({ on = true, className }: { on?: boolean; className?: string }) {
  return <ArtGlyph emoji="⭐" muted={!on} className={cn("text-[15px]", !on && "opacity-60", className)} />;
}

export function TaskArt({ task, className }: { task: Pick<Task, "kind" | "requestCategory" | "freelance">; className?: string }) {
  const emojiOf = useTaskEmoji();
  return <ArtTile emoji={emojiOf(task)} className={className} />;
}
