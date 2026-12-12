import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import type { Task } from "@/lib/data/types";
import { baht, clock, timeAgo } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { statusMetaFor, TASK_FLOW } from "@/lib/status";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-tracker";
import { TaskArt } from "@/components/ui/task-art";
import { cn } from "@/lib/utils";

/** จุดความคืบหน้า 6 ขั้นแบบย่อ */
export function StepDots({ status, className }: { status: Task["status"]; className?: string }) {
  const idx = TASK_FLOW.indexOf(status);
  if (idx < 0) return null;
  return (
    <span aria-hidden className={cn("flex gap-1", className)}>
      {TASK_FLOW.map((s, i) => (
        <span key={s} className={cn("h-1.5 flex-1 rounded-full", i <= idx ? "bg-orange-500" : "bg-line-strong")} />
      ))}
    </span>
  );
}

/** ชื่อขั้นสั้น ๆ ใต้แถบความคืบหน้า (งานในมอ 6 ขั้น · ฟรีแลนซ์ 5 ขั้น ไม่มีรอคนรับ) */
const STEP_SHORT: Record<string, string> = {
  open: "รอคนรับ",
  awaiting_payment: "รอจ่าย",
  paid: "จ่ายแล้ว",
  in_progress: "กำลังทำ",
  delivered: "ส่งของ",
  released: "ได้รับของ",
};
const STEP_SHORT_FREELANCE: Record<string, string> = { ...STEP_SHORT, paid: "รอเริ่ม", delivered: "รอตรวจ", released: "เสร็จ" };

/**
 * แถบขั้นของงานพร้อมชื่อขั้น (ใช้ทั้งการ์ดในงานของฉันและการ์ดผู้รับงานในหน้าติดตาม · D-076)
 * describe = แสดงคำอธิบายสถานะปัจจุบันใต้แถบ
 */
export function StepTrack({ task, describe = false, note, className }: { task: Pick<Task, "kind" | "status">; describe?: boolean; note?: string; className?: string }) {
  const freelance = task.kind === "freelance";
  const flow = freelance ? TASK_FLOW.filter((s) => s !== "open") : TASK_FLOW;
  const at = flow.indexOf(task.status);
  if (at < 0) return null;
  const labels = freelance ? STEP_SHORT_FREELANCE : STEP_SHORT;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <ol aria-label="ขั้นของงาน" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${flow.length}, minmax(0, 1fr))` }}>
        {flow.map((s, i) => (
          <li key={s} aria-current={i === at ? "step" : undefined} className="flex flex-col items-center gap-1.5">
            <span className={cn("h-1.5 w-full rounded-full", i <= at ? "bg-orange-500" : "bg-line-strong")} />
            <span className={cn("text-center text-[11px] leading-tight", i === at ? "font-semibold text-orange-700" : "text-ink-muted")}>{labels[s]}</span>
          </li>
        ))}
      </ol>
      {describe ? <p className="text-xs leading-snug text-ink-soft">{note ?? statusMetaFor(task).description}</p> : null}
    </div>
  );
}

/**
 * การ์ดงานฝาก (ใช้ร่วม: งานของฉัน, งานรอบตัวของคนรับงาน, Admin)
 * variant "ant" แสดงค่าหิ้วเด่น และไม่แสดงข้อมูลส่วนตัว
 */
export function TaskCard({
  task,
  href,
  variant = "user",
  header,
  footer,
  footerFlush = false,
  track = variant === "user",
}: {
  task: Task;
  href: string;
  variant?: "user" | "ant";
  /** แถบบนสุดของการ์ด เช่น ผู้รับผิดชอบงาน (D-078) */
  header?: React.ReactNode;
  footer?: React.ReactNode;
  /** แถบปุ่มเต็มความกว้างการ์ด ไม่มีขอบใน (แบ่งช่องด้วยเส้น) */
  footerFlush?: boolean;
  /** แสดงแถบขั้นของงาน (ค่าเริ่มต้น: เฉพาะการ์ดฝั่งผู้จ้าง) */
  track?: boolean;
}) {
  return (
    <Card className="overflow-hidden">
      {header ? <div className="border-b border-line px-4 py-3">{header}</div> : null}
      <Link href={href} className="flex flex-col gap-4 p-4 outline-none hover:bg-cream/60">
        <div className="flex items-start gap-3">
          <TaskArt task={task} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="truncate font-bold text-ink" translate="no">{task.title}</p>
              {variant === "ant" ? (
                <span className="shrink-0 font-display text-lg font-bold text-ink">
                  {task.openPrice ? "รอข้อเสนอ" : baht(task.kind === "freelance" || (task.kind === "food" && task.fee === 0) ? task.total : task.fee)}
                </span>
              ) : (
                <StatusBadge status={task.status} kind={task.kind} className="shrink-0" />
              )}
            </div>
            <p className="text-sm text-ink-muted">
              {taskKindLabel(task)} · {timeAgo(task.createdAt)}
            </p>
            {task.roundId ? (
              <span className="mt-1 inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700">
                {task.roundDepartAt ? `สั่งรวมรอบ · ออก ${clock(task.roundDepartAt)}` : "สั่งรวมรอบ"}
              </span>
            ) : null}
            {variant === "ant" ? (
              <p className="mt-1 flex items-center gap-1 text-sm text-ink-soft">
                <MapPin className="size-4 shrink-0" aria-hidden />
                <span className="truncate">
                  {task.kind === "freelance"
                    ? task.dropoff.label
                    : task.pickup.label === task.dropoff.label
                      ? `นัดเจอที่ ${task.dropoff.label}`
                      : `${task.pickup.label.split(" · ")[0]} → ${task.dropoff.label}`}
                </span>
              </p>
            ) : (
              <p className="mt-0.5 text-sm font-semibold text-ink">{task.openPrice && task.status === "open" ? "รอเสนอราคา" : baht(task.total)}</p>
            )}
          </div>
          <ChevronRight className="mt-1 size-5 shrink-0 text-ink-muted" aria-hidden />
        </div>
        {/* ขั้นของงาน เต็มความกว้างการ์ด แบบเดียวกับหน้าติดตามงาน (D-076 · ไม่มีคำอธิบายใต้แถบ D-077) */}
        {track ? <StepTrack task={task} /> : null}
      </Link>
      {footer ? <div className={footerFlush ? "border-t border-line" : "border-t border-line px-4 py-3"}>{footer}</div> : null}
    </Card>
  );
}
