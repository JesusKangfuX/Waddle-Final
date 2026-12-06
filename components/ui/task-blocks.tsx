import { Ban, Camera, CheckCircle2, Clock3, EyeOff, Hourglass, Scale, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import type { Task } from "@/lib/data/types";
import { baht, dateTime } from "@/lib/format";
import { serviceForTask, TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import type { GooseState } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ชิ้นแสดงรายละเอียดงานที่ใช้ร่วม: tracker ผู้ใช้, หน้างานมด, ชำระเงิน, Admin */

export function gooseForTask(task: Pick<Task, "status" | "kind">): GooseState {
  switch (task.status) {
    case "open":
      return "waiting";
    case "awaiting_payment":
      return "payment";
    case "paid":
      return "delivering";
    case "in_progress":
      return task.kind === "laundry" ? "laundry" : task.kind === "library" ? "library" : "delivering";
    case "delivered":
    case "released":
      return "success";
    case "disputed":
      return "serious";
    case "cancelled":
    case "expired":
      return "empty";
  }
}

/** รายละเอียดเฉพาะบริการ (ขนาด ผู้รับ จำนวนถุง ฯลฯ) */
function metaRows(task: Task): [string, React.ReactNode][] {
  const rows: [string, React.ReactNode][] = [];
  if (task.parcel) rows.push(["ขนาดพัสดุ", `${task.parcel.size}${task.parcel.fragile ? " · แตกง่าย ถือระวัง" : ""}`]);
  if (task.gift) {
    rows.push(["ผู้รับ", task.gift.recipientName]);
    if (task.gift.message) rows.push(["การ์ดข้อความ", `“${task.gift.message}”`]);
  }
  if (task.laundry)
    rows.push(
      ["จำนวน", `${task.laundry.bags} ถุง · ${task.laundry.service === "wash_dry" ? "ซัก + อบ" : "ซัก + อบ + พับ"}`],
      ["ส่งคืนภายใน", dateTime(task.laundry.returnBy)],
    );
  if (task.library)
    rows.push(
      ["วัน/เวลา", `${dateTime(task.library.date).split(" · ")[0]} · ${task.library.timeSlot}`],
      ["ที่นั่ง", `${task.library.seats} ที่ · ${task.library.zone}`],
      [
        "กฎห้องสมุด",
        <Badge key="rule" tone="sun" size="sm">
          รอยืนยันกฎห้องสมุด
        </Badge>,
      ],
    );
  if (task.etaMin && !["released", "cancelled", "expired"].includes(task.status)) rows.push(["เวลาโดยประมาณ", `${task.etaMin} นาที`]);
  if (task.note) rows.push(["หมายเหตุ", task.note]);
  return rows;
}

type Stamp = { label: string; icon: LucideIcon; cls: string };

function paymentStamp(task: Task): Stamp {
  switch (task.status) {
    case "open":
      return { label: "ยังไม่ต้องจ่าย · รอคนรับงาน", icon: Clock3, cls: "bg-cream-deep text-ink-soft" };
    case "awaiting_payment":
      return { label: "รอชำระเงิน", icon: Wallet, cls: "bg-sun-100 text-sun-700" };
    case "paid":
    case "in_progress":
    case "delivered":
      return { label: "ชำระแล้ว · เงินพักกลาง", icon: ShieldCheck, cls: "bg-sky-100 text-sky-700" };
    case "disputed":
      return { label: "เงินพักกลาง · รอแอดมินตัดสิน", icon: Scale, cls: "bg-red-100 text-red-700" };
    case "released":
      return { label: "ได้รับของแล้ว · โอนให้มดแล้ว", icon: CheckCircle2, cls: "bg-grass-100 text-grass-700" };
    case "expired":
      return { label: "หมดเวลา · ไม่มีการเก็บเงิน", icon: Hourglass, cls: "bg-cream-deep text-ink-soft" };
    case "cancelled":
      return task.closedReason?.includes("คืนเงิน")
        ? { label: "ยกเลิก · คืนเงินแล้ว", icon: Ban, cls: "bg-cream-deep text-ink-soft" }
        : { label: "ยกเลิก · ไม่มีการเก็บเงิน", icon: Ban, cls: "bg-cream-deep text-ink-soft" };
  }
}

/** เลขอ้างอิงสั้นของงาน */
export function shortRef(id: string) {
  return `#${id.replace(/^t-/, "").slice(-6).toUpperCase()}`;
}

/**
 * ใบสรุปงานแบบใบเสร็จ: รับที่ → ส่งที่ · รายการ · รายละเอียด · ค่าของ/ค่าหิ้ว/รวม · สถานะเงิน
 * viewer "ant" แสดงยอดที่มดจะได้รับ · revealed=false ซ่อนเลขห้อง/ข้อมูลส่วนตัว
 */
export function Receipt({
  task,
  viewer = "requester",
  revealed = true,
  className,
}: {
  task: Task;
  viewer?: "requester" | "ant" | "admin";
  revealed?: boolean;
  className?: string;
}) {
  const service = serviceForTask(task);
  const Icon = service.icon;
  const rows = metaRows(task);
  const samePlace = (task.pickup.pointId && task.pickup.pointId === task.dropoff.pointId) || task.pickup.label === task.dropoff.label;
  const stamp = paymentStamp(task);
  const StampIcon = stamp.icon;

  return (
    <section aria-label="ใบสรุปงาน" className={cn("drop-shadow-[0_6px_14px_rgb(31_42_74_/_0.08)]", className)}>
      <div className="rounded-t-2xl border border-b-0 border-line bg-white px-4 pb-3 pt-4">
        {/* หัวใบ */}
        <div className="flex items-start gap-3">
          <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", TONE_SOFT_BG[service.tone], TONE_ICON[service.tone])}>
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-ink-muted">ใบสรุปงาน · {service.label}</p>
            <h2 className="text-lg font-bold leading-snug">{task.title}</h2>
          </div>
          <div className="shrink-0 text-right text-xs text-ink-muted">
            <p className="font-mono font-semibold text-ink-soft">{shortRef(task.id)}</p>
            <p>{dateTime(task.createdAt)}</p>
          </div>
        </div>

        {/* เส้นทาง */}
        <ol aria-label="เส้นทาง" className="mt-4 flex flex-col">
          {samePlace ? null : (
            <li className="relative flex gap-3 pb-3">
              <span aria-hidden className="absolute left-[7px] top-5 h-[calc(100%-12px)] w-0.5 rounded-full bg-line-strong" />
              <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full border-[3px] border-orange-500 bg-white" />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold text-ink-muted">รับที่</span>
                <span className="block font-semibold leading-snug">{task.pickup.label}</span>
              </span>
            </li>
          )}
          <li className="flex gap-3">
            <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full bg-grass-500 ring-[3px] ring-grass-100" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-ink-muted">{samePlace ? "นัดเจอที่" : "ส่งที่"}</span>
              <span className="block font-semibold leading-snug">{task.dropoff.label}</span>
              {task.dropoff.privateDetail ? (
                revealed ? (
                  <span className="block text-sm text-ink-soft">{task.dropoff.privateDetail}</span>
                ) : (
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
                    <EyeOff className="size-4 shrink-0" aria-hidden />
                    รายละเอียดจุดส่งแสดงหลังผู้ฝากชำระเงิน
                  </span>
                )
              ) : null}
            </span>
          </li>
        </ol>

        <Dashed />

        {/* รายการ */}
        <h3 className="sr-only">รายการ</h3>
        {task.items.length ? (
          <ul className="flex flex-col gap-2.5">
            {task.items.map((it, i) => (
              <li key={i} className="grid grid-cols-[2.25rem_1fr_auto] items-start gap-2 text-sm">
                <span className="rounded-md bg-cream px-1 py-0.5 text-center font-semibold tabular-nums text-ink-soft">{it.qty}×</span>
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{it.name}</span>
                  {it.detail ? <span className="block text-xs text-ink-muted">{it.detail}</span> : null}
                </span>
                <span className="text-right font-semibold tabular-nums">{it.price ? baht(it.price * it.qty) : "—"}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">ไม่มีรายการสินค้า (ค่าบริการอย่างเดียว)</p>
        )}

        {rows.length ? (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-cream px-3 py-2.5 text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <Dashed />

        {/* ยอด */}
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between text-ink-soft">
            <dt>ค่าของ/ค่าบริการ</dt>
            <dd className="tabular-nums">{baht(task.itemsTotal)}</dd>
          </div>
          <div className="flex justify-between text-ink-soft">
            <dt>ค่าหิ้ว</dt>
            <dd className="tabular-nums">{baht(task.fee)}</dd>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <dt className="text-base font-bold">รวมทั้งหมด</dt>
            <dd className="text-2xl font-bold tabular-nums">{baht(task.total)}</dd>
          </div>
        </dl>
        {viewer === "ant" ? (
          <p className="mt-2 rounded-xl bg-grass-100 px-3 py-2 text-sm text-grass-700">
            คุณจะได้รับ <b>{baht(task.total)}</b> (ค่าของคืน + ค่าหิ้ว) ทันทีที่ผู้ฝากกด “ได้รับของแล้ว”
          </p>
        ) : null}

        <p className={cn("mt-3 flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", stamp.cls)}>
          <StampIcon className="size-4 shrink-0" aria-hidden />
          {stamp.label}
        </p>
        {task.closedReason && ["cancelled", "expired"].includes(task.status) ? (
          <p className="mt-2 text-center text-xs text-ink-muted">{task.closedReason}</p>
        ) : null}
        <p className="mt-2 text-center text-[11px] text-ink-muted">DEMO – ไม่มีการเก็บเงินจริง</p>
      </div>
      {/* ขอบหยักแบบใบเสร็จ */}
      <div
        aria-hidden
        className="h-3"
        style={{
          background: "radial-gradient(circle at 7px 0, transparent 6.5px, var(--color-white) 7px) 0 0 / 14px 12px repeat-x",
        }}
      />
    </section>
  );
}

function Dashed() {
  return <div aria-hidden className="my-3 border-t-2 border-dashed border-line" />;
}

export function HandoffPhoto({ caption = "รูปตอนส่งของจากมด" }: { caption?: string }) {
  return (
    <figure className="flex items-center gap-3 rounded-lg border border-line bg-cream-deep p-3">
      <span className="grid size-16 shrink-0 place-items-center rounded-md border border-line bg-white">
        <Camera className="size-7 text-ink" aria-hidden />
      </span>
      <figcaption className="text-sm text-ink-soft">
        <span className="block font-semibold text-ink">{caption}</span>
        ภาพจำลอง (เฟส 6 เก็บรูปจริงใน Storage)
      </figcaption>
    </figure>
  );
}
