import { Info, ShieldAlert, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  info: { box: "border-sky-500/40 bg-sky-100", icon: Info, iconCls: "text-sky-700" },
  warn: { box: "border-sun-700/30 bg-sun-100", icon: TriangleAlert, iconCls: "text-sun-700" },
  safety: { box: "border-red-600/40 bg-red-100", icon: ShieldAlert, iconCls: "text-red-700" },
} as const;

/** กล่องแจ้งเตือน/กฎความปลอดภัยในหน้า */
export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: keyof typeof TONES;
  title?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div role="note" className={cn("flex gap-3 rounded-lg border p-3", t.box, className)}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", t.iconCls)} aria-hidden />
      <div className="text-sm text-ink-soft">
        {title ? <p className="font-bold text-ink">{title}</p> : null}
        {children}
      </div>
    </div>
  );
}
