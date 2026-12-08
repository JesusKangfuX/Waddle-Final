import { Check, Ban, Hourglass, Scale } from "lucide-react";
import type { TaskStatus, TaskTimelineEntry } from "@/lib/data/types";
import { ANT_FREELANCE_STATUS_DESC, ANT_STATUS_DESC, FLOW_STEP_LABEL, FREELANCE_STATUS_META, TASK_FLOW, TASK_STATUS_META } from "@/lib/status";
import { clock } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const BADGE_TONE = {
  orange: "orange",
  sky: "sky",
  grass: "grass",
  sun: "sun",
  red: "red",
  neutral: "neutral",
} as const;

export function StatusBadge({ status, kind, className }: { status: TaskStatus; kind?: string; className?: string }) {
  const meta = { ...TASK_STATUS_META[status], ...(kind === "freelance" ? FREELANCE_STATUS_META[status] : undefined) };
  return (
    <Badge tone={BADGE_TONE[meta.tone]} className={className}>
      {meta.label}
    </Badge>
  );
}

/**
 * Tracker แบบขั้นแนวตั้ง — ใช้ร่วมทุกบริการ
 * สถานะพิเศษ (ข้อพิพาท/ยกเลิก) แสดงเป็นแถบด้านบน + ขั้นที่ไปถึงล่าสุด
 */
export function StatusTracker({
  status,
  timeline,
  kind,
  viewer = "requester",
  note,
  className,
}: {
  status: TaskStatus;
  timeline: TaskTimelineEntry[];
  /** freelance = ไม่มีขั้นรอคนรับ และใช้คำว่าส่งงาน/อนุมัติ */
  kind?: string;
  /** ant = มุมมองคนรับงาน/ฟรีแลนซ์ (ข้อความบอกว่าตัวเองต้องทำอะไร) */
  viewer?: "requester" | "ant";
  /** ข้อความแทนคำอธิบายขั้นปัจจุบัน เช่น "ฟรีแลนซ์กำลังแก้งาน (รอบ 1/2)" */
  note?: string;
  className?: string;
}) {
  const freelance = kind === "freelance";
  const antDesc = viewer === "ant" ? (freelance ? ANT_FREELANCE_STATUS_DESC : ANT_STATUS_DESC) : undefined;
  const FLOW = freelance ? TASK_FLOW.filter((s) => s !== "open") : TASK_FLOW;
  const labelOf = (s: TaskStatus) =>
    (viewer === "ant" && s === "released" ? (freelance ? "อนุมัติแล้ว · เงินเข้ากระเป๋าคุณ" : "ได้รับของ · เงินเข้ากระเป๋าคุณ") : undefined) ??
    (freelance ? FREELANCE_STATUS_META[s]?.label : undefined) ??
    FLOW_STEP_LABEL[s] ??
    TASK_STATUS_META[s].label;
  const descOf = (s: TaskStatus) =>
    (s === status ? note : undefined) ?? antDesc?.[s] ?? (freelance ? FREELANCE_STATUS_META[s]?.description : undefined) ?? TASK_STATUS_META[s].description;
  // นับเฉพาะรอบล่าสุด: ถ้าคนรับงานถอนตัวแล้วงานกลับขึ้นบอร์ด ให้เริ่มนับจาก "รอคนรับงาน" ครั้งล่าสุด
  const lastOpen = timeline.map((t) => t.status).lastIndexOf("open");
  const current = lastOpen > 0 ? timeline.slice(lastOpen) : timeline;
  const reached = new Map(current.map((t) => [t.status, t.at]));
  const special = status === "disputed" || status === "cancelled" || status === "expired";
  const lastFlow = special
    ? Math.max(...current.map((t) => FLOW.indexOf(t.status)).filter((i) => i >= 0), 0)
    : FLOW.indexOf(status);

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      {special ? (
        <div
          className={cn(
            "flex items-start gap-3 rounded-lg border p-3",
            status === "disputed" ? "border-red-600 bg-red-100" : "border-line-strong bg-cream-deep",
          )}
        >
          {status === "disputed" ? (
            <Scale className="mt-0.5 size-5 shrink-0 text-red-700" aria-hidden />
          ) : status === "expired" ? (
            <Hourglass className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden />
          ) : (
            <Ban className="mt-0.5 size-5 shrink-0 text-ink-muted" aria-hidden />
          )}
          <div>
            <p className="font-bold text-ink">{TASK_STATUS_META[status].label}</p>
            <p className="text-sm text-ink-soft">{TASK_STATUS_META[status].description}</p>
          </div>
        </div>
      ) : null}
      <ol aria-label="ขั้นตอนงาน" className="flex flex-col">
        {FLOW.map((step, i) => {
          const done = i < lastFlow || (i === lastFlow && (step === "released" || special));
          const current = !special && i === lastFlow && step !== "released";
          // แสดงเวลาเฉพาะขั้นที่ผ่านมาแล้ว (งานที่กลับขึ้นบอร์ดจะไม่โชว์เวลาเก่าของขั้นถัดไป)
          const at = i <= lastFlow ? reached.get(step) : undefined;
          const last = i === FLOW.length - 1;
          return (
            <li key={step} className="relative flex gap-3 pb-4 last:pb-0" aria-current={current ? "step" : undefined}>
              {!last ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute left-[15px] top-8 h-[calc(100%-28px)] w-0.5 rounded-full",
                    i < lastFlow ? "bg-grass-500" : "bg-line-strong",
                  )}
                />
              ) : null}
              <span
                aria-hidden
                className={cn(
                  "relative z-10 grid size-8 shrink-0 place-items-center rounded-full border text-sm font-bold",
                  done && "border-ink bg-grass-500 text-ink",
                  current && "border-orange-500 bg-orange-500 text-ink shadow-pop-sm",
                  !done && !current && "border-line-strong bg-white text-ink-muted",
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3.5} /> : i + 1}
                {current ? (
                  <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-orange-500/40 motion-reduce:hidden" />
                ) : null}
              </span>
              <div className="flex min-h-8 flex-1 flex-col justify-center">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn("font-semibold", done || current ? "text-ink" : "text-ink-muted")}>
                    {labelOf(step)}
                    <span className="sr-only">{done ? " (ผ่านแล้ว)" : current ? " (ขั้นปัจจุบัน)" : " (ยังไม่ถึง)"}</span>
                  </span>
                  {at ? <span className="text-xs text-ink-muted">{clock(at)}</span> : null}
                </div>
                {current ? <p className="text-sm text-ink-soft">{descOf(step)}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
