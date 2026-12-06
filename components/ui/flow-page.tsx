import { Goose, type GooseState } from "@/components/goose/goose";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

/**
 * โครงหน้าฟอร์ม/flow: TopBar + หัวสั้นมีห่าน (ไม่บังคับ) + เนื้อหา + ช่องปุ่มติดล่าง
 */
export function FlowPage({
  title,
  subtitle,
  goose,
  intro,
  topRight,
  children,
  action,
  className,
  backHref,
}: {
  title: string;
  subtitle?: React.ReactNode;
  goose?: GooseState;
  intro?: React.ReactNode;
  topRight?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  backHref?: string;
}) {
  return (
    <>
      <TopBar title={title} subtitle={subtitle} right={topRight} backHref={backHref} />
      <div className={cn("flex flex-col gap-5 px-4 pt-1", action ? "pb-action" : "pb-10", className)}>
        {goose || intro ? (
          <div className="flex items-center gap-3 rounded-2xl bg-orange-50 p-3">
            {goose ? <Goose state={goose} size={72} decorative /> : null}
            <div className="min-w-0 flex-1 text-sm text-ink-soft">{intro}</div>
          </div>
        ) : null}
        {children}
      </div>
      {action}
    </>
  );
}

/** กล่องรวมฟิลด์เป็นส่วน ๆ */
export function FormSection({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <fieldset className={cn("flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 shadow-card", className)}>
      {title ? <legend className="float-left mb-1 w-full text-base font-semibold text-ink">{title}</legend> : null}
      {children}
    </fieldset>
  );
}
