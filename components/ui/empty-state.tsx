import { Goose, type GooseState } from "@/components/goose/goose";
import { cn } from "@/lib/utils";

/** สถานะว่าง/ผิดพลาด: ห่าน + ข้อความ + ปุ่มชวนทำต่อ */
export function EmptyState({
  title,
  description,
  goose = "empty",
  action,
  className,
  gooseSize = 140,
}: {
  title: string;
  description?: React.ReactNode;
  goose?: GooseState | null;
  action?: React.ReactNode;
  className?: string;
  gooseSize?: number;
}) {
  return (
    <div className={cn("flex flex-col items-center gap-2 px-6 py-8 text-center", className)}>
      {goose ? <Goose state={goose} size={gooseSize} decorative /> : null}
      <p className="text-lg font-semibold text-ink">{title}</p>
      {description ? <p className="max-w-[32ch] text-sm text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
