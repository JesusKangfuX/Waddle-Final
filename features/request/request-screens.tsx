"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Clock3, FlaskConical, HeartHandshake, MapPin, ShieldCheck, ShieldX, Sparkles, Wallet } from "lucide-react";
import { data, useMutation, useQuery, type Offer, type RequestCategory, type RequestUrgency, type ServiceRequest, type Task } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { moderateRequest, PRICE_CAP } from "@/lib/moderation";
import { categoryOf, REQUEST_CATEGORIES, REQUEST_STATUS_META, timeLeft, URGENCY_OPTIONS, urgencyOf } from "@/lib/requests";
import { SERVICES, TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import { toast } from "@/lib/toast";
import { useKickOutOnExpire } from "@/lib/use-kick-out";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Goose } from "@/components/goose/goose";
import { MyGoose, MyGooseWalker } from "@/components/goose/my-goose";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { ServiceIcon } from "@/components/ui/service-icon";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { OfferCard } from "@/features/request/offer-card";
import { customCategoryOf, useAgainTask } from "@/features/tasks/again";
import { cn } from "@/lib/utils";

/* ================================================================== */
/* R1 ฝากอะไรดี: งานทั่วไป = ตั้งค่าจ้างเอง ใครว่างก็กดรับ               */
/*              ขอยืมของ = ประกาศให้คนที่มีของเสนอค่ายืม (เสนอราคา)      */
/* ================================================================== */

/** เวลารอคนรับของงานจากหน้านี้ ตามความเร่ง (นาที) */
const URGENCY_WAIT: Record<RequestUrgency, number> = { "30m": 30, today: 60 * 8, week: 60 * 24 * 7 };
const isCategory = (v: string | null): v is RequestCategory => REQUEST_CATEGORIES.some((c) => c.key === v);
/** บริการที่มีฟอร์มของตัวเอง (กรอกน้อยกว่า) — แสดงบนหน้าเลือก ให้ปุ่ม "+ ฝาก" มีครบทุกแบบในที่เดียว */
const PRESET_SERVICES = SERVICES.filter((s) => ["food", "parcel", "gift", "laundry", "library"].includes(s.key));

/** R1 ฝากอะไรดี · ?again=<งานเดิม> กรอกหมวด หัวข้อ รายละเอียด และค่าจ้างจากงานเดิมให้ (ฝากซ้ำจากหน้าแรก) */
export function NewRequestScreen() {
  const again = useAgainTask("custom");
  if (again === undefined) return <PageSkeleton />;
  return <NewRequestForm again={again} />;
}

function NewRequestForm({ again }: { again: Task | null }) {
  const router = useRouter();
  const preset = useSearchParams().get("category");
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [category, setCategory] = useState<RequestCategory | null>(again ? customCategoryOf(again) : isCategory(preset) ? preset : null);
  const [title, setTitle] = useState(again?.title ?? "");
  const [detail, setDetail] = useState(again?.note ?? "");
  // ค่าเริ่มต้น = จุด "ส่งที่" ที่เลือกไว้บนหน้าแรก
  const [pickedPoint, setPointId] = useState<string | null>(again?.dropoff.pointId ?? null);
  const pointId = pickedPoint ?? cart?.pickupPointId ?? "pp-lecture";
  const [urgency, setUrgency] = useState<RequestUrgency>("today");
  const [budget, setBudget] = useState(again ? String(again.fee) : "");
  const [itemsCost, setItemsCost] = useState(again?.items[0]?.price ? String(again.items[0].price) : "");
  const [ack, setAck] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; ack?: string; budget?: string; items?: string }>({});
  const [checking, setChecking] = useState(false);
  const create = useMutation(data.createRequest);
  const createJob = useMutation(data.createTask);

  const budgetNum = budget.trim() ? Number(budget) : undefined;
  const itemsNum = itemsCost.trim() ? Number(itemsCost) : undefined;
  const verdict = useMemo(
    () =>
      category
        ? moderateRequest({ title, detail, category, budget: budgetNum })
        : null,
    [title, detail, category, budgetNum],
  );
  const typed = title.trim().length + detail.trim().length > 0;

  if (!category) {
    const borrow = categoryOf("borrow");
    const BorrowIcon = borrow.icon;
    return (
      <>
        <TopBar title="ฝากอะไรดี?" backHref="/" />
        <div className="flex flex-col gap-6 px-4 pb-10 pt-1">
          <div className="flex items-center gap-3">
            <MyGoose track="user" state="wave" size={84} />
            <div>
              <p className="text-lg font-semibold leading-snug">บอกห่านมาเลย ตอนนี้ต้องการอะไร</p>
              <p className="text-sm text-ink-muted">มีคนรับงานก่อน แล้วค่อยจ่าย</p>
            </div>
          </div>

          <section aria-labelledby="rq-services" className="flex flex-col gap-3">
            <div>
              <h2 id="rq-services" className="font-semibold">
                บริการสำเร็จรูป · กรอกน้อย
              </h2>
              <p className="text-sm text-ink-muted">มีร้าน ราคา และขั้นตอนให้เลือกครบ</p>
            </div>
            <ul className="grid grid-cols-5 gap-1" aria-label="บริการสำเร็จรูป">
              {PRESET_SERVICES.map((s) => (
                <li key={s.key}>
                  <ServiceIcon service={s} />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="rq-anyone" className="flex flex-col gap-3">
            <div>
              <h2 id="rq-anyone" className="font-semibold">
                ฝากงานทั่วไป · ใครว่างก็กดรับได้
              </h2>
              <p className="text-sm text-ink-muted">ตั้งค่าจ้างเอง คนแรกที่กดรับได้งานในราคานั้น</p>
            </div>
            <ul className="grid grid-cols-2 gap-2.5" aria-label="หมวดงาน">
              {REQUEST_CATEGORIES.filter((c) => c.key !== "borrow").map((c) => {
                const Icon = c.icon;
                return (
                  <li key={c.key}>
                    <button
                      type="button"
                      onClick={() => setCategory(c.key)}
                      className="press flex w-full items-center gap-3 rounded-2xl border border-line bg-white p-3 text-left shadow-card outline-none hover:border-line-strong focus-visible:ring-4 focus-visible:ring-orange-500/30"
                    >
                      <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", TONE_SOFT_BG[c.tone], TONE_ICON[c.tone])}>
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold leading-tight">{c.label}</span>
                        <span className="block text-xs leading-snug text-ink-muted">{c.hint}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="rq-borrow" className="flex flex-col gap-3">
            <div>
              <h2 id="rq-borrow" className="font-semibold">
                ประกาศขอยืมของ · ให้คนเสนอราคา
              </h2>
              <p className="text-sm text-ink-muted">คนที่มีของเสนอค่ายืมมาในแชท คุณเลือกข้อเสนอที่ถูกใจ</p>
            </div>
            <button
              type="button"
              onClick={() => setCategory("borrow")}
              className="press flex w-full items-center gap-3 rounded-2xl border border-red-100 bg-red-100/60 p-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-red-700 shadow-pop-sm">
                <BorrowIcon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold leading-tight">{borrow.label}</span>
                <span className="block text-xs leading-snug text-ink-soft">เช่น {borrow.example}</span>
              </span>
              <Badge tone="red" size="sm">
                เสนอราคา
              </Badge>
            </button>
          </section>

          <p className="flex items-start gap-2 text-xs text-ink-muted">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
            ทุกโพสต์ถูกคัดกรองอัตโนมัติทันที (คำหยาบ เนื้อหาทางเพศ หาคู่ ขายบริการ สินค้าต้องห้าม ทุจริตการศึกษา) ไม่ต้องรอแอดมิน
          </p>
        </div>
      </>
    );
  }

  const cat = categoryOf(category);
  const CatIcon = cat.icon;
  const isBorrow = category === "borrow";
  const hasItems = category === "buy" || category === "print";

  const submit = async () => {
    const next: typeof errors = {};
    if (title.trim().length < 4) next.title = "เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)";
    if (!isBorrow && budgetNum === undefined) next.budget = "ตั้งค่าจ้างก่อนโพสต์ (คนรับงานจะเห็นราคานี้)";
    else if (budgetNum !== undefined && (!Number.isFinite(budgetNum) || budgetNum < 5 || budgetNum > PRICE_CAP))
      next.budget = `ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP}`;
    if (itemsNum !== undefined && (!Number.isFinite(itemsNum) || itemsNum > 2000)) next.items = "ค่าของโดยประมาณไม่เกิน ฿2,000";
    if (!ack) next.ack = "ติ๊กยืนยันกฎก่อนโพสต์";
    setErrors(next);
    if (Object.keys(next).length || verdict?.level === "block") return;
    setChecking(true);
    await new Promise((r) => setTimeout(r, 900));
    const point = points?.find((p) => p.id === pointId);
    const place = { label: point?.name ?? "จุดนัดรับ", pointId };

    if (isBorrow) {
      const res = await create.mutate({ category, title, detail, place, urgency, budget: budgetNum });
      setChecking(false);
      if (!res.ok) return;
      toast("ผ่านการคัดกรองอัตโนมัติ ประกาศขอยืมขึ้นบอร์ดแล้ว รอคนเสนอราคา", "success");
      router.replace(`/request/${res.value.id}`);
      return;
    }

    const name = title.trim();
    const res = await createJob.mutate({
      kind: "custom",
      title: name,
      pickup: place,
      dropoff: place,
      items: [{ name, qty: 1, price: hasItems ? (itemsNum ?? 0) : 0, detail: hasItems && itemsNum ? `${cat.label} · ค่าของโดยประมาณ (มดสำรองจ่าย)` : cat.label }],
      fee: budgetNum ?? 0,
      note: detail.trim() || undefined,
      waitMinutes: URGENCY_WAIT[urgency],
    });
    setChecking(false);
    if (!res.ok) return;
    toast("โพสต์งานแล้ว ใครว่างก็กดรับได้ — ยังไม่ต้องจ่ายจนกว่าจะมีคนรับ", "success");
    router.replace(`/tasks/${res.value.id}`);
  };

  return (
    <>
      <TopBar
        title={cat.label}
        subtitle={isBorrow ? "ประกาศขอยืม · คนที่มีของจะเสนอราคามา" : "ตั้งค่าจ้างเอง · ใครว่างก็กดรับได้"}
        backHref="/request/new"
      />
      <div className="flex flex-col gap-5 px-4 pb-action pt-1">
        <button
          type="button"
          onClick={() => setCategory(null)}
          className="flex w-fit items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm shadow-pop-sm"
        >
          <span className={cn("grid size-7 place-items-center rounded-full", TONE_SOFT_BG[cat.tone])}>
            <CatIcon className="size-4" aria-hidden />
          </span>
          {cat.label}
          <span className="text-orange-700">เปลี่ยน</span>
        </button>

        <Field label={isBorrow ? "อยากยืมอะไร" : "อยากให้ช่วยอะไร"} htmlFor="rq-title" error={errors.title}>
          <Input id="rq-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={`เช่น ${cat.example}`} />
        </Field>
        <Field
          label="รายละเอียด"
          htmlFor="rq-detail"
          optional
          hint={isBorrow ? "รุ่น/ขนาด ยืมกี่ชั่วโมง คืนเมื่อไร" : "บอกจำนวน ยี่ห้อ เวลานัด หรือสิ่งที่คนรับงานควรรู้"}
        >
          <Textarea id="rq-detail" value={detail} maxLength={400} onChange={(e) => setDetail(e.target.value)} />
        </Field>
        <ModerationPreview verdict={verdict} typed={typed} />
        <PickupPointPicker id="rq-point" value={pointId} onChange={setPointId} label={isBorrow ? "นัดรับ-คืนที่" : "นัดเจอที่"} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">ต้องการภายใน</legend>
          <div className="flex gap-2" role="radiogroup">
            {URGENCY_OPTIONS.map((u) => (
              <Chip key={u.key} role="radio" selected={urgency === u.key} onClick={() => setUrgency(u.key)} className="flex-1 justify-center">
                {u.short}
              </Chip>
            ))}
          </div>
          <p className="text-xs text-ink-muted">ถ้าไม่มีใครรับ โพสต์จะหายจากบอร์ดเองเมื่อหมดเวลา ({urgencyOf(urgency).label})</p>
        </fieldset>
        {isBorrow ? (
          <Field label="ค่ายืมที่ให้ได้" htmlFor="rq-budget" optional error={errors.budget} hint={`ไม่เกิน ฿${PRICE_CAP} · คนที่มีของจะเสนอราคามาเอง คุณเลือกได้`}>
            <BahtInput id="rq-budget" value={budget} onChange={setBudget} placeholder="30" />
          </Field>
        ) : (
          <>
            <Field label="ค่าจ้าง (ค่าหิ้ว)" htmlFor="rq-budget" error={errors.budget} hint={`฿5–${PRICE_CAP} · คนแรกที่กดรับได้งานในราคานี้`}>
              <BahtInput id="rq-budget" value={budget} onChange={setBudget} placeholder="40" />
            </Field>
            {hasItems ? (
              <Field label="ค่าของโดยประมาณ" htmlFor="rq-items" optional error={errors.items} hint="ให้คนรับงานสำรองจ่ายก่อน รวมในยอดที่คุณจ่าย (พักเงินกลาง)">
                <BahtInput id="rq-items" value={itemsCost} onChange={setItemsCost} placeholder="60" />
              </Field>
            ) : null}
          </>
        )}

        <RuleAck id="rq-ack" checked={ack} onChange={setAck} error={errors.ack}>
          {isBorrow
            ? "ยืนยันว่าไม่ใช่ของต้องห้าม จะคืนตามนัด และจะตกลงราคาผ่านแอปเท่านั้น"
            : "ยืนยันว่าไม่ใช่สินค้าต้องห้าม งานทุจริตการศึกษา และจะจ่ายผ่านแอปหลังมีคนรับงานเท่านั้น"}
        </RuleAck>
      </div>
      <StickyAction>
        <Button size="lg" className="w-full" onClick={submit} loading={create.pending || createJob.pending} disabled={verdict?.level === "block"}>
          {verdict?.level === "block" ? "แก้ข้อความก่อนโพสต์" : isBorrow ? "โพสต์ประกาศขอยืม" : `โพสต์งาน${budgetNum ? ` · ค่าจ้าง ${baht(budgetNum)}` : ""}`}
        </Button>
      </StickyAction>

      <Sheet open={checking} onOpenChange={() => undefined}>
        <SheetContent showClose={false} aria-describedby={undefined}>
          <div className="flex flex-col items-center gap-2 pb-6 pt-2 text-center">
            <Goose state="thinking" size={140} decorative />
            <SheetTitle className="pr-0">ห่านกำลังคัดกรองโพสต์…</SheetTitle>
            <p className="text-sm text-ink-muted">ตรวจอัตโนมัติ ผ่านแล้วขึ้นบอร์ดทันที ไม่ต้องรอแอดมิน</p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function BahtInput({ id, value, onChange, placeholder }: { id: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted">฿</span>
      <Input id={id} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, ""))} className="pl-9" placeholder={placeholder} />
    </div>
  );
}

/** กล่องผลคัดกรองแบบสด ๆ ระหว่างพิมพ์ — ผ่าน/ไม่ผ่าน ทันที */
export function ModerationPreview({ verdict, typed }: { verdict: ReturnType<typeof moderateRequest> | null; typed: boolean }) {
  if (!verdict || !typed) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong p-3 text-sm text-ink-muted">
        <Sparkles className="size-5 shrink-0" aria-hidden />
        ระบบจะคัดกรองโพสต์ให้อัตโนมัติระหว่างที่พิมพ์
      </div>
    );
  }
  const ok = verdict.level === "ok";
  const Icon = ok ? ShieldCheck : ShieldX;
  return (
    <div role="status" aria-live="polite" className={cn("flex gap-3 rounded-2xl p-3", ok ? "bg-grass-100" : "bg-red-100")}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", ok ? "text-grass-700" : "text-red-700")} aria-hidden />
      <div className="text-sm">
        <p className="font-semibold text-ink">{ok ? "ผ่านการคัดกรอง · ขึ้นบอร์ดได้ทันที" : "โพสต์นี้ไม่ได้ — แก้ข้อความก่อน"}</p>
        {verdict.reasons.length ? (
          <ul className="mt-1 list-disc pl-4 text-ink-soft">
            {verdict.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        ) : null}
        {verdict.matched.length ? <p className="mt-1 text-xs text-ink-muted">คำที่ตรวจพบ: {verdict.matched.join(", ")}</p> : null}
        {verdict.support ? (
          <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-white px-2.5 py-2 text-ink">
            <HeartHandshake className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
            {verdict.support}
          </p>
        ) : null}
        <p className="mt-1 text-xs text-ink-muted">คัดกรองอัตโนมัติในเครื่อง ไม่ต้องรอแอดมินอนุมัติ</p>
      </div>
    </div>
  );
}

/* ================================================================== */
/* R2 คำขอของฉัน: รอตรวจ → รอข้อเสนอ (ห่านเดินรอ) → เทียบข้อเสนอ → ยอมรับ */
/* ================================================================== */

export function RequestDetailScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: req, loading } = useQuery(`request:${id}`, () => data.getRequest(id));
  const { data: offers } = useQuery(`offers:${id}`, () => data.listOffers(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const accept = useMutation(data.acceptOffer);
  const cancel = useMutation(data.cancelRequest);
  const extend = useMutation(data.extendRequest);
  const expire = useMutation(data.demoExpire);
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const status = req?.status;
  useEffect(() => {
    if (status !== "open") return;
    void data.tickRequest(id);
    const t = setInterval(() => {
      void data.tickRequest(id);
      setNow(Date.now());
    }, 2000);
    return () => clearInterval(t);
  }, [id, status]);

  // ไม่ใช่ hook ใน if: เรียกก่อน return เสมอ
  const kick = req?.status;
  useKickOutOnExpire(kick, "/tasks?tab=mine", "หมดเวลา ไม่มีใครรับคำขอนี้ — นำออกจากบอร์ดแล้ว ขยายเวลาได้จากงานของฉัน");

  if (loading && !req) return <PageSkeleton />;
  if (!req) return <EmptyState goose="error" title="ไม่พบคำขอนี้" />;

  const active = (offers ?? []).filter((o) => o.status === "active").sort((a, b) => a.price - b.price);
  const others = (offers ?? []).filter((o) => o.status !== "active" && o.status !== "superseded");
  const userOf = (uid: string) => users?.find((u) => u.id === uid);
  const threadFor = (o: Offer) => threads?.find((t) => t.id === o.threadId);
  const cat = categoryOf(req.category);
  const CatIcon = cat.icon;
  const meta = REQUEST_STATUS_META[req.status];

  const doAccept = async () => {
    if (!confirm) return;
    const res = await accept.mutate(confirm.id);
    setConfirm(null);
    if (!res.ok) return;
    toast("เลือกมดแล้ว ชำระเพื่อให้เริ่มงาน", "success");
    router.push(`/checkout?task=${res.value.id}`);
  };

  return (
    <>
      <TopBar title="คำขอของฉัน" subtitle={cat.label} backHref="/tasks?tab=mine" />
      <div className="flex flex-col gap-5 px-4 pb-10 pt-1">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <span className={cn("grid size-9 place-items-center rounded-xl", TONE_SOFT_BG[cat.tone])}>
              <CatIcon className="size-4.5" aria-hidden />
            </span>
            <span className="text-sm text-ink-muted">{cat.label}</span>
            <Badge tone={meta.tone} className="ml-auto">
              {meta.label}
            </Badge>
          </div>
          <h2 className="text-xl font-semibold leading-snug">{req.title}</h2>
          {req.detail ? <p className="text-sm text-ink-soft">{req.detail}</p> : null}
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Meta icon={<MapPin aria-hidden />} label="นัดเจอ" value={req.place.label} />
            <Meta icon={<Clock3 aria-hidden />} label={urgencyOf(req.urgency).label} value={req.status === "open" ? timeLeft(req.expiresAt, now) : "—"} />
            <Meta icon={<Wallet aria-hidden />} label="งบ" value={req.budget ? baht(req.budget) : "ให้มดเสนอ"} />
            <Meta icon={<Sparkles aria-hidden />} label="โพสต์เมื่อ" value={timeAgo(req.createdAt)} />
          </dl>
        </Card>

        {req.status === "open" ? (
          <section className="flex flex-col gap-3" aria-live="polite">
            {active.length === 0 ? (
              <Card className="flex flex-col gap-1 overflow-hidden p-4">
                <MyGooseWalker track="user" label="ห่านเดินไปมารอข้อเสนอจากมด" />
                <p className="text-center font-semibold">กำลังรอข้อเสนอจากมด…</p>
                <p className="text-center text-sm text-ink-muted">ข้อเสนอจะเด้งขึ้นที่นี่และในแชท ไม่ต้องรีเฟรช</p>
              </Card>
            ) : (
              <>
                <div className="flex items-end justify-between">
                  <h2 className="text-base font-semibold">ข้อเสนอ ({active.length})</h2>
                  <span className="flex items-center gap-1 text-xs text-ink-muted">
                    <Goose state="waiting" size={36} decorative />
                    ยังรับข้อเสนอเพิ่มได้
                  </span>
                </div>
                {active.map((o, i) => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    ant={userOf(o.antId)}
                    mode="requester"
                    best={i === 0 && active.length > 1}
                    chatHref={threadFor(o) ? `/chat/${o.threadId}` : undefined}
                    onAccept={() => setConfirm(o)}
                  />
                ))}
                <p className="text-center text-xs text-ink-muted">เรียงจากราคาถูกสุด · ต่อราคาได้ในแชท มดจะส่งการ์ดใหม่มาให้กดยอมรับ</p>
              </>
            )}
          </section>
        ) : null}

        {req.status === "matched" && req.taskId ? <MatchedBlock req={req} offers={offers ?? []} userName={(u) => userOf(u)?.name} /> : null}

        {req.status === "expired" ? (
          <Card className="flex flex-col items-center gap-2 p-5 text-center">
            <Goose state="empty" size={110} decorative />
            <p className="font-semibold">หมดเวลาแล้ว ยังไม่ได้เลือกใคร</p>
            <p className="text-sm text-ink-muted">ขยายเวลา หรือเพิ่มงบให้มดสนใจมากขึ้น</p>
            <div className="mt-2 flex w-full gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => setConfirmDelete(true)}>
                ลบโพสต์
              </Button>
              <Button className="flex-1" onClick={() => extend.mutate(req.id)} loading={extend.pending}>
                ขยายเวลา
              </Button>
            </div>
          </Card>
        ) : null}

        {others.length > 0 && req.status !== "open" ? (
          <section className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-ink-muted">ข้อเสนออื่น</h2>
            {others.map((o) => (
              <OfferCard key={o.id} offer={o} ant={userOf(o.antId)} mode="plain" />
            ))}
          </section>
        ) : null}

        {req.status === "open" ? (
          <Button variant="ghost" className="text-red-700" onClick={() => setConfirmDelete(true)}>
            ลบคำขอนี้
          </Button>
        ) : null}

        {req.status === "open" ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม
            </p>
            <Button variant="secondary" size="sm" loading={expire.pending} onClick={() => expire.mutate({ type: "request", id: req.id })}>
              จำลอง: หมดเวลาทันที
            </Button>
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="ลบคำขอนี้จริงไหม?"
        description="คำขอจะหายจากบอร์ด ข้อเสนอทั้งหมดปิดอัตโนมัติ · ลบแล้วกู้คืนไม่ได้"
        confirmLabel="ลบคำขอ"
        cancelLabel="ไม่ลบ"
        onConfirm={async () => {
          if (!(await cancel.mutate(req.id)).ok) return;
          toast("ลบคำขอแล้ว", "success");
          router.replace("/tasks?tab=mine");
        }}
      />
      <Sheet open={Boolean(confirm)} onOpenChange={(v) => !v && setConfirm(null)}>
        <SheetContent>
          {confirm ? (
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <SheetTitle>เลือก{userOf(confirm.antId)?.name ?? "มด"} {baht(confirm.price)}?</SheetTitle>
                <SheetDescription>มดคนนี้รับผิดชอบงานแล้ว ข้อเสนออื่นปิดอัตโนมัติ · ชำระ (DEMO) แล้วเงินพักกลางไว้ จนคุณกด “ได้รับของแล้ว” จึงโอนให้มด</SheetDescription>
              </div>
              <OfferCard offer={confirm} ant={userOf(confirm.antId)} mode="plain" />
              <DemoBanner />
              <Button size="lg" onClick={doAccept} loading={accept.pending}>
                ยืนยัน ไปชำระเงิน
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function Meta({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2 rounded-xl bg-cream px-3 py-2 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-muted">
      {icon}
      <div className="min-w-0">
        <dt className="text-xs text-ink-muted">{label}</dt>
        <dd className="truncate font-medium">{value}</dd>
      </div>
    </div>
  );
}

function MatchedBlock({ req, offers, userName }: { req: ServiceRequest; offers: Offer[]; userName: (id: string) => string | undefined }) {
  const { data: task } = useQuery(req.taskId ? `task:${req.taskId}` : null, () => data.getTask(req.taskId ?? ""));
  const o = offers.find((x) => x.id === req.acceptedOfferId);
  if (!task || !o) return <ListSkeleton rows={1} />;
  const unpaid = task.status === "awaiting_payment";
  return (
    <Card tone="grass" className="flex items-center gap-3 p-4">
      <Goose state="success" size={64} decorative />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">เลือก{userName(o.antId) ?? "มด"}แล้ว · {baht(o.price)}</p>
        <p className="text-sm text-ink-soft">{unpaid ? "มดรับงานแล้ว · ชำระ (DEMO) เพื่อให้เริ่มงาน" : "งานเริ่มแล้ว ติดตามสถานะได้เลย"}</p>
      </div>
      <Button asChild size="sm" variant={unpaid ? "primary" : "secondary"}>
        <Link href={unpaid ? `/checkout?task=${task.id}` : `/tasks/${task.id}`}>
          {unpaid ? "ชำระ" : "ติดตาม"}
          <ChevronRight aria-hidden />
        </Link>
      </Button>
    </Card>
  );
}

/* ================================================================== */
/* รายการคำขอของฉัน (ใช้ในหน้างานของฉัน/หน้าแรก)                         */
/* ================================================================== */

export function MyRequestsList({ limit, onlyActive = false }: { limit?: number; onlyActive?: boolean }) {
  const { data: reqs, loading } = useQuery("my-requests", () => data.listMyRequests());
  const { data: offers } = useQuery("all-offers", async () => {
    const list = await data.listMyRequests();
    const all = await Promise.all(list.map((r) => data.listOffers(r.id)));
    return all.flat();
  });
  if (loading && !reqs) return <ListSkeleton rows={2} />;
  let list = (reqs ?? []).filter((r) => r.status !== "removed");
  if (onlyActive) list = list.filter((r) => r.status === "open");
  if (limit) list = list.slice(0, limit);
  if (!list.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {list.map((r) => {
        const meta = REQUEST_STATUS_META[r.status];
        const cat = categoryOf(r.category);
        const Icon = cat.icon;
        const count = offers?.filter((o) => o.requestId === r.id && o.status === "active").length ?? 0;
        return (
          <li key={r.id}>
            <Link href={`/request/${r.id}`} className="press flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card outline-none hover:border-line-strong">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-ink-soft", TONE_SOFT_BG[cat.tone])}>
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.title}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {r.status === "open" ? (count ? `${count} ข้อเสนอ · แตะเพื่อเทียบราคา` : "รอข้อเสนอจากมด") : cat.label}
                </span>
              </span>
              {r.status === "open" && count ? (
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-orange-500 px-1.5 text-xs font-bold text-ink">{count}</span>
              ) : (
                <Badge tone={meta.tone} size="sm">
                  {meta.label}
                </Badge>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
