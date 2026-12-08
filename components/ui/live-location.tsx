"use client";

import { Navigation } from "lucide-react";
import type { Task } from "@/lib/data";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

/** ระยะทางจำลองของงานในมอ (เมตร) และความเร็วเดิน/ปั่น (เมตร/นาที) */
const ROUTE_M = 650;
const SPEED_M_PER_MIN = 90;

function lastAt(task: Task, status: Task["status"]) {
  for (let i = task.timeline.length - 1; i >= 0; i--) if (task.timeline[i].status === status) return new Date(task.timeline[i].at).getTime();
  return undefined;
}

/** ความคืบหน้าบนเส้นทาง 0–1 จากสถานะ + เวลาที่ผ่านไป (DEMO — ของจริงมาจาก GPS ของคนรับงาน) */
export function routeProgress(task: Task, now: number) {
  if (["delivered", "released"].includes(task.status)) return 1;
  if (task.status === "in_progress") {
    const since = lastAt(task, "in_progress") ?? now;
    const eta = Math.max(5, task.etaMin ?? 12);
    return Math.min(0.95, 0.35 + ((now - since) / 60_000 / eta) * 0.6);
  }
  if (task.status === "paid") {
    const since = lastAt(task, "paid") ?? now;
    return Math.min(0.3, ((now - since) / 60_000 / 5) * 0.3);
  }
  return 0;
}

/** จุดบนเส้นโค้ง (quadratic) จากจุดรับ → จุดส่ง */
const P0 = { x: 44, y: 148 };
const P1 = { x: 120, y: 30 };
const P2 = { x: 290, y: 56 };
function pointAt(t: number) {
  const u = 1 - t;
  return { x: u * u * P0.x + 2 * u * t * P1.x + t * t * P2.x, y: u * u * P0.y + 2 * u * t * P1.y + t * t * P2.y };
}

/**
 * ตำแหน่งคนรับงานแบบเรียลไทม์ (D-073) — แสดงเฉพาะระหว่างงานเดิน (จ่ายแล้ว → ส่งของ)
 * DEMO: ตำแหน่งจำลองจากเวลา · ของจริงใช้ GPS ที่คนรับงานแชร์ระหว่างทำงานเท่านั้น
 */
export function LiveLocation({ task, runnerName, className }: { task: Task; runnerName: string; className?: string }) {
  const now = useNow(4000);
  const t = now === null ? 0 : routeProgress(task, now);
  const me = pointAt(t);
  const left = Math.round(ROUTE_M * (1 - t));
  const etaMin = Math.max(1, Math.ceil(left / SPEED_M_PER_MIN));
  const arrived = t >= 1;
  const same = task.pickup.label === task.dropoff.label;
  const phase = arrived ? "ถึงจุดส่งแล้ว" : task.status === "paid" ? `กำลังไป${same ? "จุดนัด" : "รับของ"}` : "กำลังมาส่ง";

  return (
    <section aria-label={`ตำแหน่งของ ${runnerName}`} className={cn("flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-soft", className)}>
      <div className="flex items-center gap-2">
        <span className="relative flex size-2.5">
          {arrived ? null : <span className="absolute inline-flex size-full animate-ping rounded-full bg-grass-500 opacity-60" />}
          <span className="relative inline-flex size-2.5 rounded-full bg-grass-500" />
        </span>
        <p className="flex-1 text-sm font-semibold text-ink">
          {runnerName} · {phase}
        </p>
        <span className="text-xs text-ink-muted">อัปเดตสด</span>
      </div>

      <svg viewBox="0 0 320 180" role="img" aria-label={arrived ? "คนรับงานถึงจุดส่งแล้ว" : `อีกประมาณ ${left} เมตร`} className="w-full rounded-2xl bg-cream">
        {/* ตึก/ถนนในมอ (ภาพประกอบ) */}
        <rect x="70" y="92" width="64" height="44" rx="8" className="fill-cream-deep" />
        <rect x="168" y="100" width="88" height="52" rx="8" className="fill-cream-deep" />
        <rect x="200" y="14" width="56" height="26" rx="6" className="fill-cream-deep" />
        <rect x="16" y="20" width="62" height="40" rx="8" className="fill-cream-deep" />
        <path d={`M${P0.x} ${P0.y} Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-white" />
        <path
          d={`M${P0.x} ${P0.y} Q${P1.x} ${P1.y} ${P2.x} ${P2.y}`}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="1 8"
          className="stroke-ink/30"
        />
        {/* จุดรับ (ส้ม) · จุดส่ง (เขียว) */}
        <circle cx={P0.x} cy={P0.y} r="8" className="fill-white stroke-orange-500" strokeWidth="4" />
        <circle cx={P2.x} cy={P2.y} r="9" className="fill-grass-500 stroke-white" strokeWidth="3" />
        {/* คนรับงาน */}
        <g style={{ transform: `translate(${me.x}px, ${me.y}px)`, transition: "transform 1.2s ease-out" }}>
          <circle r="15" className="fill-sky-500/20" />
          <circle r="9" className="fill-sky-500 stroke-white" strokeWidth="3" />
        </g>
      </svg>

      <ol className="flex flex-col gap-1.5 text-sm">
        {same ? null : (
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full border-2 border-orange-500 bg-white" />
            <span className="w-11 shrink-0 text-xs text-ink-muted">รับที่</span>
            <span className="truncate font-medium text-ink">{task.pickup.label}</span>
          </li>
        )}
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-grass-500" />
          <span className="w-11 shrink-0 text-xs text-ink-muted">{same ? "นัดเจอ" : "ส่งที่"}</span>
          <span className="truncate font-medium text-ink">{task.dropoff.label}</span>
        </li>
      </ol>

      <p className="flex items-center gap-2 rounded-xl bg-sky-100/70 px-3 py-2 text-sm text-ink-soft">
        <Navigation className="size-4 shrink-0 text-sky-700" aria-hidden />
        {arrived ? "ถึงจุดส่งแล้ว · ตรวจของแล้วกด “ได้รับของแล้ว”" : `อีกประมาณ ${left} ม. · ถึงในราว ${etaMin} นาที`}
      </p>
      <p className="text-xs text-ink-muted">ตำแหน่งจำลอง (DEMO) · ของจริงแชร์จาก GPS ของคนรับงานเฉพาะระหว่างทำงาน และหยุดแชร์ทันทีเมื่อส่งของ</p>
    </section>
  );
}
