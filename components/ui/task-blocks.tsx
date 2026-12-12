import { Ban, Camera, CheckCircle2, Clock3, EyeOff, Hourglass, ReceiptText, Scale, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { TaskArt } from "@/components/ui/task-art";
import type { Task } from "@/lib/data/types";
import { baht, clock, dateTime } from "@/lib/format";
import { keepThai } from "@/lib/thai";
import { taskKindLabel } from "@/lib/services";
import type { GooseState } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PRINT_PRODUCTS } from "@/lib/pricing";

/* ชิ้นแสดงรายละเอียดงานที่ใช้ร่วม: tracker ผู้ใช้, หน้างานคนรับงาน, ชำระเงิน, Admin */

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

/**
 * รายละเอียดเฉพาะบริการ (ขนาด ผู้รับ เครื่องซัก งานพิมพ์ ฯลฯ)
 * revealed=false ซ่อนข้อมูลส่วนตัว (ชื่อหน้ากล่อง เลขพัสดุ ลิงก์ไฟล์) จนกว่าคนฝากชำระเงิน
 */
function metaRows(task: Task, revealed = true): [string, React.ReactNode][] {
  const rows: [string, React.ReactNode][] = [];
  const hidden = "แสดงหลังคนฝากชำระเงิน";
  if (task.parcel) {
    const p = task.parcel;
    // ข้อมูลพัสดุผิดรูป (ไม่ใช่ข้อความ) ต้องไม่ทำให้หน้างานพัง (B-25)
    const txt = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
    const sizeText = ({ S: "ใส่เป้ได้ ไม่เกิน 2 กก.", M: "ถือมือเดียว ไม่เกิน 5 กก.", L: "ต้องใช้สองมือ ไม่เกิน 15 กก." } as Record<string, string>)[txt(p.size)] ?? "";
    rows.push(["ขนาดพัสดุ", `${txt(p.size)} · ${sizeText}${p.fragile ? " · แตกง่าย ถือระวัง" : ""}`]);
    if (p.mode === "pickup") {
      rows.push(["ชื่อหน้ากล่อง", revealed ? txt(p.labelName) || "—" : hidden]);
      if (p.tracking) rows.push(["เลขพัสดุ", revealed ? txt(p.tracking) : hidden]);
      if (txt(p.carrier)) rows.push(["ขนส่ง", txt(p.carrier)]);
    }
    if (p.cod) rows.push(["เก็บเงินปลายทาง", `${baht(p.cod)} · คนรับงานสำรองจ่าย`]);
    if (p.toDoor) rows.push(["ส่งถึง", "หน้าห้อง (เลขห้องอยู่ที่จุดส่ง)"]);
    if (txt(p.receiverName)) rows.push(["ผู้รับปลายทาง", revealed ? txt(p.receiverName) : hidden]);
    if (isPhotoUrl(p.photo))
      rows.push([
        "รูปพัสดุ",
        // eslint-disable-next-line @next/next/no-img-element
        <img loading="lazy" decoding="async" key="photo" src={p.photo} alt="รูปพัสดุ" className="max-h-48 w-auto rounded-xl object-cover" />,
      ]);
  }
  if (task.receipt) {
    const r = task.receipt;
    rows.push(
      ["ค่าของตามใบเสร็จ", `${baht(r.amount)} (งบ ${baht(r.budget)})${r.refund > 0 ? ` · คืนคนฝาก ${baht(r.refund)}` : ""}`],
      ["ใบเสร็จ", <ReceiptPhoto key="receipt" photo={r.photo} className="max-h-48 w-auto" />],
    );
  }
  if (task.gift) {
    const g = task.gift;
    // B-24: ชื่อผู้รับ/การ์ดข้อความแสดงหลังจ่าย (ฐานจริงก็ไม่ส่งมาให้คนที่ยังไม่ได้รับงาน)
    rows.push(["ผู้รับ", revealed ? g.recipientName || "—" : hidden]);
    rows.push(["ถึงมือผู้รับ", g.deliverAt ? dateTime(g.deliverAt) : "เร็วที่สุดหลังได้ของ"]);
    if (g.anonymous) rows.push(["ผู้ส่ง", "ไม่บอกชื่อ (เซอร์ไพรส์)"]);
    if (g.message) rows.push(["การ์ดข้อความ", revealed ? `“${g.message}”` : hidden]);
  }
  if (task.laundry) {
    const l = task.laundry;
    const loads = (l.loads ?? []).map((x) => `${x.kg} กก. × ${x.qty}`).join(" · ");
    const service = { wash: "ซักอย่างเดียว (ไม่อบ)", wash_dry: "ซัก + อบแห้ง", wash_dry_fold: "ซัก + อบ + พับ" }[l.service];
    rows.push(["เครื่องซัก", loads || "—"], ["บริการ", service ?? "—"], ["น้ำยา", l.detergent === "own" ? "คนฝากใส่น้ำยามาในถุง" : "ใช้ผงซัก + ปรับผ้านุ่มของร้าน"], ["ส่งคืนภายใน", dateTime(l.returnBy)]);
  }
  if (task.print) {
    const pr = task.print;
    const binding = { none: "ไม่เย็บ", staple: "เย็บมุม", glue: "เข้าเล่มสันกาว", ring: "เข้าเล่มสันห่วง" }[pr.binding];
    const link = pr.fileLink && /^https?:\/\//i.test(pr.fileLink) ? pr.fileLink : undefined;
    const isDoc = !pr.product || pr.product === "doc";
    const prod = PRINT_PRODUCTS.find((x) => x.key === pr.product);
    rows.push(
      isDoc
        ? ["งานพิมพ์", `${(pr.paper ?? "a4").toUpperCase()} · ${pr.color ? "สี" : "ขาวดำ"} · ${pr.duplex ? "หน้า-หลัง" : "หน้าเดียว"}${pr.perSheet > 1 ? ` · ${pr.perSheet} สไลด์/หน้า` : ""}`]
        : ["งานพิมพ์", `${prod?.label ?? "งานพิมพ์"}${pr.size ? ` · ${pr.size}` : ""}`],
      isDoc ? ["จำนวน", `${pr.pages} หน้าในไฟล์ × ${pr.copies} ชุด`] : ["จำนวน", `${pr.copies} ชิ้น`],
      ...(isDoc ? [["เข้าเล่ม", binding] as [string, string]] : []),
      [
        "ไฟล์",
        !link ? (
          "ส่งไฟล์ในแชทหลังรับงาน"
        ) : revealed ? (
          <a key="file" href={link} target="_blank" rel="noreferrer" className="break-all font-semibold text-orange-700 underline">
            เปิดลิงก์ไฟล์
          </a>
        ) : (
          `แนบลิงก์แล้ว · ${hidden}`
        ),
      ],
    );
  }
  if (task.library) {
    const lb = task.library;
    const hold = lb.holdMinutes >= 60 ? `${lb.holdMinutes / 60} ชม.` : `${lb.holdMinutes} นาที`;
    rows.push(
      ["วัน/เวลา", `${dateTime(lb.date).split(" · ")[0]} · ${lb.startTime === "asap" ? "เร็วที่สุด" : `มีที่นั่งรอตั้งแต่ ${lb.startTime} น.`}`],
      ["ที่นั่ง", `${lb.seats} ที่ · ${lb.zone}${lb.needsPlug ? " · มีปลั๊กไฟ" : ""}`],
      ["เฝ้าที่รอได้", `นานสุด ${hold}`],
      [
        "กฎห้องสมุด",
        <Badge key="rule" tone="sun" size="sm">
          รอยืนยันกฎห้องสมุด
        </Badge>,
      ],
    );
  }
  if (task.freelance) {
    if (task.freelance.mode === "onsite" && task.freelance.when) rows.push(["นัดวันเวลา", task.freelance.when]);
    const fl = task.freelance;
    rows.push(["ตกลงดีลเมื่อ", dateTime(task.createdAt)]);
    rows.push(["ระยะเวลาทำงาน", `${fl.days} วัน นับจากชำระเงิน`]);
    const paidAt = task.timeline.find((x) => x.status === "paid")?.at;
    if (paidAt && !["released", "cancelled", "expired"].includes(task.status)) {
      const due = new Date(new Date(paidAt).getTime() + fl.days * 86400000);
      const left = Math.ceil((due.getTime() - Date.now()) / 86400000);
      rows.push(["กำหนดส่ง", `${dateTime(due.toISOString())} · ${left > 0 ? `เหลือ ${left} วัน` : "ถึงกำหนดแล้ว"}`]);
    }
    rows.push(["ขอแก้ได้", "ไม่จำกัด"]); // นโยบายขอแก้ได้ไม่จำกัด (D-086) · ข้อมูลเก่าที่เก็บจำนวนครั้งไว้ก็แสดงตามนโยบายเดียวกัน
    if (task.freelance.milestones) rows.push(["แบ่งโอน", task.freelance.milestones.map((m, i) => `${i + 1}) ${m.title} ${baht(m.amount)}${m.status === "released" ? " ✓" : ""}`).join(" · ")]);
  }
  if (task.etaMin && !["released", "cancelled", "expired"].includes(task.status)) rows.push(["เวลาโดยประมาณ", `${task.etaMin} นาที`]);
  // หมายเหตุที่คนพิมพ์เอง: โหมดอังกฤษไม่แปลทับ
  if (task.note)
    rows.push([
      "หมายเหตุ",
      <span key="note" translate="no" className="break-all [overflow-wrap:anywhere]">
        {task.note}
      </span>,
    ]);
  return rows;
}

type Stamp = { label: string; icon: LucideIcon; cls: string };

/** ออเดอร์ร้านนักศึกษาแบบรับเอง (ไม่มีค่าหิ้ว เจ้าของร้านทำเอง) */
const isShopOrder = (task: Task) => task.kind === "food" && task.fee === 0 && !task.openPrice && Boolean(task.storeId);

function paymentStamp(task: Task, viewer: "requester" | "ant" | "admin"): Stamp {
  switch (task.status) {
    case "open":
      return viewer === "ant"
        ? { label: "งานยังว่าง · คนฝากจ่ายหลังคุณรับ", icon: Clock3, cls: "bg-cream-deep text-ink-soft" }
        : { label: "ยังไม่ต้องจ่าย · รอคนรับงาน", icon: Clock3, cls: "bg-cream-deep text-ink-soft" };
    case "awaiting_payment":
      return { label: "รอชำระเงิน", icon: Wallet, cls: "bg-sun-100 text-sun-700" };
    case "paid":
    case "in_progress":
    case "delivered":
      return { label: "ชำระแล้ว · เงินที่ระบบถือไว้", icon: ShieldCheck, cls: "bg-sky-100 text-sky-700" };
    case "disputed":
      return { label: "เงินที่ระบบถือไว้ · รอแอดมินตัดสิน", icon: Scale, cls: "bg-red-100 text-red-700" };
    case "released":
      return task.kind === "freelance"
        ? { label: "อนุมัติงานแล้ว · โอนให้ฟรีแลนซ์แล้ว", icon: CheckCircle2, cls: "bg-grass-100 text-grass-700" }
        : isShopOrder(task)
          ? { label: "ได้รับของแล้ว · โอนให้ร้านแล้ว", icon: CheckCircle2, cls: "bg-grass-100 text-grass-700" }
          : task.kind === "market"
            ? { label: "ได้รับของแล้ว · โอนให้ผู้ขายและคนรับงานแล้ว", icon: CheckCircle2, cls: "bg-grass-100 text-grass-700" }
            : { label: "ได้รับของแล้ว · โอนให้คนรับงานแล้ว", icon: CheckCircle2, cls: "bg-grass-100 text-grass-700" };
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
 * viewer "ant" แสดงยอดที่คนรับงานจะได้รับ · revealed=false ซ่อนเลขห้อง/ข้อมูลส่วนตัว
 */
export function Receipt({ task, viewer = "requester", revealed = true, className }: { task: Task; viewer?: "requester" | "ant" | "admin"; revealed?: boolean; className?: string }) {
  const rows = metaRows(task, revealed);
  const stamp = paymentStamp(task, viewer);
  const shopOrder = isShopOrder(task);
  const StampIcon = stamp.icon;

  return (
    <section aria-label="ใบสรุปงาน" className={cn("drop-shadow-[0_6px_14px_rgb(31_42_74_/_0.08)]", className)}>
      <div className="rounded-t-2xl border border-b-0 border-line bg-white px-4 pb-3 pt-4">
        {/* หัวใบ */}
        <div className="flex items-start gap-3">
          <TaskArt task={task} className="size-10 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-wide text-ink-muted">ใบสรุปงาน · {shopOrder ? "ออเดอร์ร้าน" : taskKindLabel(task)}</p>
            <h2 className="text-lg font-bold leading-snug">{task.title}</h2>
            {task.roundId ? (
              <span className="mt-1 inline-flex rounded-full bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-700">
                {task.roundDepartAt ? `สั่งรวมรอบ · ออก ${clock(task.roundDepartAt)}` : "สั่งรวมรอบ"}
              </span>
            ) : null}
          </div>
          <div className="shrink-0 text-right text-xs text-ink-muted">
            <p className="font-mono font-semibold text-ink-soft">{shortRef(task.id)}</p>
            <p>{dateTime(task.createdAt)}</p>
          </div>
        </div>

        {/* เส้นทาง */}
        <ol aria-label="เส้นทาง" className="mt-4 flex flex-col">
          <li className={cn("relative flex gap-3 pb-3", task.pickup.label === task.dropoff.label && "hidden")}>
            <span aria-hidden className="absolute left-[7px] top-5 h-[calc(100%-12px)] w-0.5 rounded-full bg-line-strong" />
            <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full border-[3px] border-orange-500 bg-white" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-ink-muted">รับที่</span>
              <span className="block font-semibold leading-snug">{task.pickup.label}</span>
            </span>
          </li>
          <li className="flex gap-3">
            <span aria-hidden className="mt-1 size-4 shrink-0 rounded-full bg-grass-500 ring-[3px] ring-grass-100" />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-ink-muted">{task.kind === "freelance" ? "ทำงานแบบ" : task.pickup.label === task.dropoff.label ? "นัดเจอที่" : "ส่งที่"}</span>
              <span className="block font-semibold leading-snug">{task.dropoff.label}</span>
              {task.dropoff.privateDetail ? (
                revealed ? (
                  <span className="block text-sm text-ink-soft">{task.dropoff.privateDetail}</span>
                ) : (
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-muted">
                    <EyeOff className="size-4 shrink-0" aria-hidden />
                    {task.status === "released" || task.status === "cancelled" ? "ซ่อนรายละเอียดจุดส่งแล้ว (งานจบ)" : "รายละเอียดจุดส่งแสดงหลังคนฝากชำระเงิน"}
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
                  <span className="block font-medium text-ink">{keepThai(it.name)}</span>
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
                <dd className="min-w-0 text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <Dashed />

        {/* ยอด */}
        <dl className="flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between text-ink-soft">
            <dt>{task.kind === "freelance" ? "ค่าจ้าง" : task.kind === "market" ? "ราคาสินค้า (จ่ายผู้ขาย)" : "ค่าของ/ค่าบริการ"}</dt>
            <dd className="tabular-nums">{baht(task.itemsTotal)}</dd>
          </div>
          {task.kind === "freelance" || shopOrder ? null : (
            <div className="flex justify-between text-ink-soft">
              <dt>{task.requestCategory === "borrow" ? "ค่ายืม" : "ค่าหิ้ว"}</dt>
              <dd className="tabular-nums">{task.openPrice ? "รอข้อเสนอ" : baht(task.fee)}</dd>
            </div>
          )}
          {task.coupon ? (
            <div className="flex justify-between text-grass-700">
              <dt>{`คูปอง ${task.coupon.label}`}</dt>
              <dd className="tabular-nums">−{baht(task.coupon.amount)}</dd>
            </div>
          ) : null}
          <div className="mt-1 flex items-baseline justify-between">
            <dt className="text-base font-bold">รวมทั้งหมด</dt>
            <dd className="text-2xl font-bold tabular-nums">{task.openPrice ? (task.itemsTotal ? `${baht(task.itemsTotal)} + ค่าหิ้ว` : "ตามข้อเสนอ") : baht(task.total - (task.coupon?.amount ?? 0))}</dd>
          </div>
        </dl>
        {viewer === "ant" && !["released", "cancelled", "expired"].includes(task.status) ? (
          <p className="mt-2 rounded-xl bg-grass-100 px-3 py-2 text-sm text-grass-700">
            {task.kind === "freelance" ? (
              task.freelance?.milestones ? (
                <>
                  แบ่งโอน {task.freelance.milestones.length} งวด · ได้รับแล้ว <b>{baht(task.freelance.milestones.filter((m) => m.status === "released").reduce((s, m) => s + m.amount, 0))}</b> · เหลือ{" "}
                  <b>{baht(task.freelance.milestones.filter((m) => m.status !== "released").reduce((s, m) => s + m.amount, 0))}</b> (โอนทีละงวดเมื่อผู้จ้างอนุมัติ)
                </>
              ) : (
                <>
                  คุณจะได้รับ <b>{baht(task.total)}</b> เมื่อผู้จ้างกด “อนุมัติงาน”
                </>
              )
            ) : task.kind === "market" ? (
              <>
                คุณได้ค่าหิ้ว <b>{baht(task.fee)}</b> · ราคาสินค้า {baht(task.itemsTotal)} ระบบโอนให้ผู้ขายเอง (ไม่ต้องสำรองจ่าย)
              </>
            ) : task.kind === "food" && task.fee === 0 && !task.openPrice ? (
              <>
                ยอดขาย <b>{baht(task.total)}</b> เข้ากระเป๋าเมื่อลูกค้ากด “ได้รับของแล้ว”
              </>
            ) : task.openPrice && !task.fee ? (
              <>ค่าหิ้วตามข้อเสนอที่คนฝากเลือก · เสนอราคาแล้วจะรู้ยอดที่ได้{task.itemsTotal ? ` (+ ค่าของคืน ${baht(task.itemsTotal)})` : ""}</>
            ) : (
              <>
                คุณจะได้รับ <b>{baht(task.total)}</b> (ค่าหิ้ว {baht(task.fee)}
                {task.itemsTotal ? ` + ค่าของคืน ${baht(task.itemsTotal)}` : ""}) เมื่อคนฝากกด “ได้รับของแล้ว”
              </>
            )}
          </p>
        ) : null}

        <p className={cn("mt-3 flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold", stamp.cls)}>
          <StampIcon className="size-4 shrink-0" aria-hidden />
          {stamp.label}
        </p>
        {task.closedReason && ["cancelled", "expired"].includes(task.status) ? <p className="mt-2 text-center text-xs text-ink-muted">{task.closedReason}</p> : null}
        <p className="mt-2 text-center text-[11px] text-ink-muted">DEMO – ไม่มีการเก็บเงินจริง</p>
      </div>
      {/* ขอบหยักแบบใบเสร็จ */}
      <div
        aria-hidden
        className="h-3"
        style={{
          background: "radial-gradient(circle at 7px 100%, transparent 6.5px, var(--color-white) 7px) 0 0 / 14px 12px repeat-x",
        }}
      />
    </section>
  );
}

function Dashed() {
  return <div aria-hidden className="my-3 border-t-2 border-dashed border-line" />;
}

/** รูปจริงมีที่อยู่เป็น URL · ใบเสร็จจากปุ่ม DEMO "จำลองขั้นต่อไป" เป็น "demo-photo" (หรือไม่ได้แนบรูป) → กล่องภาพจำลองแทนไอคอนรูปเสีย (D-124) */
export function isPhotoUrl(photo: string | null | undefined): photo is string {
  return typeof photo === "string" && /^(https?:|data:|blob:|\/)/.test(photo);
}

export function ReceiptPhoto({ photo, className }: { photo?: string | null; className?: string }) {
  if (isPhotoUrl(photo)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img loading="lazy" decoding="async" src={photo} alt="ใบเสร็จค่าของ" className={cn("rounded-xl object-cover", className)} />;
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-cream-deep px-2.5 py-2 text-xs text-ink-soft">
      <ReceiptText className="size-5 shrink-0 text-ink" aria-hidden />
      {photo ? "ภาพจำลอง (ตัวอย่าง)" : "ไม่ได้แนบรูป"}
    </span>
  );
}

/** รูปตอนส่งของ (วางไว้ให้ต้องมีรูป) · รูปจริง = แสดงรูป (B-38) · รูปจาก DEMO = กล่องภาพจำลอง */
export function HandoffPhoto({ photo, caption = "รูปตอนส่งของจากคนรับงาน" }: { photo?: string | null; caption?: string }) {
  if (isPhotoUrl(photo)) {
    return (
      <figure className="flex flex-col gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" src={photo} alt={caption} className="max-h-64 w-auto self-start rounded-xl object-cover" />
        <figcaption className="text-sm font-semibold text-ink">{caption}</figcaption>
      </figure>
    );
  }
  return (
    <figure className="flex items-center gap-3 rounded-lg border border-line bg-cream-deep p-3">
      <span className="grid size-16 shrink-0 place-items-center rounded-md border border-line bg-white">
        <Camera className="size-7 text-ink" aria-hidden />
      </span>
      <figcaption className="text-sm text-ink-soft">
        <span className="block font-semibold text-ink">{caption}</span>
        ภาพจำลอง (ตัวอย่าง)
      </figcaption>
    </figure>
  );
}
