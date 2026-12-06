import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";
import type { Task } from "@/lib/data/types";
import { baht, timeAgo } from "@/lib/format";
import { routeLabel, serviceForTask } from "@/lib/services";
import { TASK_FLOW } from "@/lib/status";
import { Card } from "@/components/ui/card";
import { ExpiryChip } from "@/components/ui/expiry-chip";
import { StatusBadge } from "@/components/ui/status-tracker";
import { Thumb } from "@/components/ui/thumb-art";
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

/**
 * การ์ดงานฝาก (ใช้ร่วม: งานของฉัน, งานรอบตัวของมด, Admin)
 * variant "ant" แสดงค่าหิ้วเด่น และไม่แสดงข้อมูลส่วนตัว
 */
export function TaskCard({
  task,
  href,
  variant = "user",
  footer,
}: {
  task: Task;
  href: string;
  variant?: "user" | "ant";
  footer?: React.ReactNode;
}) {
  const service = serviceForTask(task);
  return (
    <Card className="overflow-hidden">
      <Link href={href} className="flex items-start gap-3 p-4 outline-none hover:bg-cream/60">
        <Thumb icon={service.icon} tone={service.tone} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-bold text-ink">{task.title}</p>
            {variant === "ant" ? (
              <span className="shrink-0 font-display text-lg font-bold text-ink">{baht(task.fee)}</span>
            ) : (
              <StatusBadge status={task.status} className="shrink-0" />
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {service.label} · {timeAgo(task.createdAt)}
          </p>
          {task.status === "open" && task.expiresAt ? <ExpiryChip expiresAt={task.expiresAt} className="mt-1" /> : null}
          {variant === "ant" ? (
            <p className="mt-1 flex items-center gap-1 text-sm text-ink-soft">
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{routeLabel(task)}</span>
            </p>
          ) : (
            <div className="mt-2 flex items-center gap-3">
              <StepDots status={task.status} className="flex-1" />
              <span className="text-sm font-semibold text-ink">{baht(task.total)}</span>
            </div>
          )}
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-ink-muted" aria-hidden />
      </Link>
      {footer ? <div className="border-t border-line px-4 py-3">{footer}</div> : null}
    </Card>
  );
}
