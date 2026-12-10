"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ArtTile } from "@/components/ui/task-art";
import { data, useQuery } from "@/lib/data";
import { useRunnerMode } from "@/components/ui/access";
import { cn } from "@/lib/utils";

/**
 * ทางเข้าบอร์ดงาน (D-054/D-055) — อยู่ท้ายกล่องเมนูฟรีแลนซ์ และในกล่องงานในมอ
 * ฟรีแลนซ์ → /freelance/jobs · งานในมอ → /freelance/jobs?tab=campus (บอกจำนวนงานที่รอคนรับ)
 */
export function BoardEntry({ kind, className }: { kind: "freelance" | "campus"; className?: string }) {
  const { data: jobs } = useQuery(kind === "campus" ? "open-jobs" : null, () => data.listOpenJobs());
  const campus = kind === "campus";
  const runner = useRunnerMode();
  // บอร์ดงานในมอเป็นของฝั่งคนรับงาน → โหมดจ้างไม่ต้องเห็น · ฟรีแลนซ์: โหมดจ้างไปที่ "โพสต์ของฉัน"
  if (campus && !runner) return null;
  return (
    <Link
      href={campus ? "/freelance/jobs?tab=campus" : runner ? "/freelance/jobs" : "/freelance/jobs?tab=mine"}
      className={cn("press flex items-center gap-3 rounded-[18px] bg-cream px-3 py-2.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", className)}
    >
      <ArtTile emoji={campus ? "📋" : "📣"} className="size-10 rounded-xl bg-white" artClassName="size-7" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">{campus ? `บอร์ดงานในมอ${jobs?.length ? ` · ${jobs.length} งานรอคนรับ` : ""}` : runner ? "บอร์ดงาน · ผู้จ้างโพสต์หาฟรีแลนซ์" : "โพสต์หาฟรีแลนซ์ของฉัน · ดูข้อเสนอที่ได้รับ"}</span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}
