"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Clock3, FlaskConical, HeartHandshake, MapPin, PencilLine, ShieldCheck, ShieldX, Sparkles, Trash2, Wallet } from "lucide-react";
import { data, useMutation, useQuery, type NewTaskInput, type Offer, type PrintMeta, type RequestCategory, type RequestUrgency, type ServiceRequest } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { moderateRequest, PRICE_CAP } from "@/lib/moderation";
import { PRICING, PRINT_PRODUCTS, printCost, type PrintBinding, type PrintPaper, type PrintProduct } from "@/lib/pricing";
import { categoryOf, DURATION_OPTIONS, durationText, REQUEST_CATEGORIES, REQUEST_FORM, REQUEST_STATUS_META, suggestFee, timeLeft, URGENCY_OPTIONS, urgencyOf } from "@/lib/requests";
import { campusEmoji, taskEmoji } from "@/lib/campus";
import { ArtGlyph, ArtTile } from "@/components/ui/task-art";
import { toast } from "@/lib/toast";
import { useKickOutOnExpire } from "@/lib/use-kick-out";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Goose } from "@/components/goose/goose";
import { MyGooseWalker } from "@/components/goose/my-goose";
import { CampusOnly, useCapabilities } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { BahtInput } from "@/components/ui/baht-input";
import { FEE_MIN, RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { sanitizeBaht } from "@/components/ui/fee-field";
import { FEE_MISSING_LABEL, FeeSummary } from "@/components/ui/fee-summary";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FormSection } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RuleAck } from "@/components/ui/rule-ack";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { ErrandPicker } from "@/features/request/errand-picker";
import { OfferCard } from "@/features/request/offer-card";
import { RowMenu } from "@/components/ui/row-menu";
import { cn } from "@/lib/utils";

/* ================================================================== */
/* R1 ฝากอะไรดี: งานทั่วไป = ตั้งค่าจ้างเอง ใครว่างก็กดรับ               */
/*              ขอยืมของ = ประกาศให้คนที่มีของเสนอค่ายืม (เสนอราคา)      */
/* ================================================================== */

/** เวลารอคนรับของงานจากหน้านี้ ตามความเร่ง (นาที) */
const URGENCY_WAIT: Record<RequestUrgency, number> = { "30m": 30, today: 60 * 8, week: 60 * 24 * 7 };
const isCategory = (v: string | null): v is RequestCategory => REQUEST_CATEGORIES.some((c) => c.key === v);

type Weight = "light" | "mid" | "heavy";
const WEIGHTS: { value: Weight; label: string; hint: string }[] = [
  { value: "light", label: "เบา", hint: "ยกคนเดียวสบาย ไม่เกิน 10 กก." },
  { value: "mid", label: "ปานกลาง", hint: "10–20 กก. เช่น กล่องหนังสือ ลังน้ำ" },
  { value: "heavy", label: "หนัก", hint: "เกิน 20 กก. เช่น ตู้เย็นเล็ก ที่นอน — บอกในรายละเอียดว่าต้องกี่คน" },
];
/** ตัวอย่างหัวข้อที่กดใส่ให้ได้เลย (ลดการพิมพ์) */
const QUICK_TITLES: Partial<Record<RequestCategory, string[]>> = {
  buy: ["เครื่องเขียน / อุปกรณ์เรียน", "ขนม / เครื่องดื่ม", "ยา / ของใช้ส่วนตัว", "อาหารจากร้านหน้ามอ"],
  deliver: ["ส่งเอกสาร", "ส่งร่ม / ของลืม", "ส่งของให้เพื่อนที่หอ", "ส่งกล่องพัสดุ"],
  carry: ["ยกกล่องของย้ายหอ", "ช่วยถือของหลายถุง", "ช่วยยกอุปกรณ์งานชมรม"],
  queue: ["ต่อคิวร้านอาหาร", "ต่อคิวกองทะเบียน", "ต่อคิวการเงิน", "ต่อคิวรับพัสดุ"],
  other: ["ช่วยจัดโต๊ะงานชมรม", "ช่วยถือป้ายกิจกรรม", "ช่วยถ่ายรูปงาน"],
};
const PARCEL_SIZES = [
  { value: "S", label: "เล็ก (ซองเอกสาร)" },
  { value: "M", label: "กลาง (กล่องรองเท้า)" },
  { value: "L", label: "ใหญ่ (กล่องลัง)" },
] as const;
/** เวลาเริ่ม + ระยะเวลา → เวลาเสร็จ (HH:MM) */
function endTime(start: string, minutes: number): string {
  const [h, m] = start.split(":").map(Number);
  const t = (h * 60 + m + minutes) % (24 * 60);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
type OutOfStock = "ask" | "similar" | "skip";
const OUT_OF_STOCK: { value: OutOfStock; label: string }[] = [
  { value: "ask", label: "ทักถามก่อน" },
  { value: "similar", label: "ซื้อของใกล้เคียงได้" },
  { value: "skip", label: "ไม่ต้องซื้อ" },
];
const BORROW_FOR = ["ไม่เกิน 3 ชม.", "1 วัน", "2–3 วัน", "1 สัปดาห์"];
const PER_SHEET: PrintMeta["perSheet"][] = [1, 2, 4, 6];
const BINDINGS: { value: PrintBinding; label: string }[] = [
  { value: "none", label: "ไม่เย็บ" },
  { value: "staple", label: "เย็บมุม (ฟรี)" },
  { value: "glue", label: `สันกาว +${baht(PRICING.print.binding.glue)}` },
  { value: "ring", label: `สันห่วง +${baht(PRICING.print.binding.ring)}` },
];
const BINDING_TEXT: Record<PrintBinding, string> = { none: "ไม่เย็บ", staple: "เย็บมุม", glue: "เข้าเล่มสันกาว", ring: "เข้าเล่มสันห่วง" };

/** ตัวอย่างหัวข้อ "งานอื่น ๆ" ให้เป็นงานช่วยในมอ (ถ่ายรูปงานรับปริญญาเป็นงานฟรีแลนซ์ ไม่ใช่งานฝาก) */
const OTHER_TITLE_PLACEHOLDER = "เช่น ช่วยจัดโต๊ะงานชมรม / ช่วยถือป้ายรับน้อง";

type FormErrors = { detail?: string; title?: string; ack?: string; budget?: string; items?: string; place?: string; pages?: string; file?: string };
const MISSING_LABEL: Record<keyof FormErrors, string> = {
  detail: "รายละเอียด",
  title: "หัวข้อ",
  place: "สถานที่",
  pages: "จำนวนหน้า",
  file: "ลิงก์ไฟล์",
  budget: "ค่าหิ้ว/ราคา",
  items: "งบค่าของ",
  ack: "ติ๊กยืนยันกฎท้ายฟอร์ม",
};

/** ชื่องานปริ้น: เติมคำนำหน้าถ้ายังไม่มี · ตามด้วยอักษรอังกฤษ/ตัวเลขต้องเว้นวรรค (เดิมได้ "ปริ้นCalculus …" · D-125) */
function withPrintPrefix(prefix: string, name: string, has: RegExp) {
  const m = has.exec(name);
  if (m) return name.replace(new RegExp(`^${m[0]}(?=[A-Za-z0-9])`), `${m[0]} `);
  return /^[A-Za-z0-9]/.test(name) || prefix === "ปริ้น" ? `${prefix} ${name}` : `${prefix}${name}`;
}

export function NewRequestScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const preset = params.get("category");
  // ?title= มาจากหน้าค้นหา ("ฝากซื้อ “คำค้น”") ใส่เป็นหัวข้อให้ก่อน
  const presetTitle = (params.get("title") ?? "").slice(0, 80);
  const { caps, known, guest } = useCapabilities();
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [category, setCategory] = useState<RequestCategory | null>(isCategory(preset) ? preset : null);
  const [title, setTitle] = useState(presetTitle);
  // โพสต์สำเร็จแล้วระหว่างรอเปลี่ยนหน้า: ปุ่มยังหมุนอยู่ กดซ้ำไม่ได้ (เดิมปุ่มกลับมากดได้ → โพสต์ซ้ำ · D-126)
  const [posted, setPosted] = useState(false);
  const [detail, setDetail] = useState("");
  // ค่าเริ่มต้น = จุด "ส่งที่" ที่เลือกไว้บนหน้าแรก
  const [pickedPoint, setPointId] = useState<string | null>(null);
  const pointId = pickedPoint ?? cart?.pickupPointId ?? "pp-lecture";
  const [place, setPlace] = useState("");
  const [time, setTime] = useState("");
  const [minutes, setMinutes] = useState(30);
  // กำหนดระยะเวลาเอง (ชั่วโมง + นาที) และเวลาเริ่มงาน
  const [customDur, setCustomDur] = useState(false);
  const [startSet, setStartSet] = useState(false);
  // B-129: วันที่เริ่ม (วันนี้/พรุ่งนี้) — เดิมมีแต่เวลา เลือกเวลาที่ผ่านไปแล้วก็โพสต์ได้
  const [startDay, setStartDay] = useState<"today" | "tomorrow">("today");
  const [weight, setWeight] = useState<Weight>("light");
  const [floors, setFloors] = useState(0);
  const [ifOut, setIfOut] = useState<OutOfStock>("ask");
  const [buyAtFront, setBuyAtFront] = useState(false);
  // งานอื่น ๆ: ถ้าต้องให้คนรับงานออกเงินซื้อของก่อน → กรอกงบค่าของ
  const [otherBuy, setOtherBuy] = useState(false);
  const [receiver, setReceiver] = useState("");
  const [parcelSize, setParcelSize] = useState<"S" | "M" | "L">("S");
  const [borrowFor, setBorrowFor] = useState(BORROW_FOR[0]);
  const [product, setProduct] = useState<PrintProduct>("doc");
  const [paper, setPaper] = useState<PrintPaper>("a4");
  const [sizeKey, setSizeKey] = useState<string>("");
  const [otherPrice, setOtherPrice] = useState("");
  const [pages, setPages] = useState("");
  const [perSheet, setPerSheet] = useState<PrintMeta["perSheet"]>(1);
  const [copies, setCopies] = useState(1);
  const [color, setColor] = useState(false);
  const [duplex, setDuplex] = useState(false);
  const [binding, setBinding] = useState<PrintBinding>("staple");
  const [fileLink, setFileLink] = useState("");
  const [urgency, setUrgency] = useState<RequestUrgency>("today");
  // null = ยังไม่พิมพ์เอง → ใช้ราคาแนะนำ (ขยับตามเวลา/น้ำหนัก/บันได) · ขอยืมของไม่เติมให้ (ให้คนที่มีของเสนอ)
  const [budgetRaw, setBudget] = useState<string | null>(null);
  const [itemsCost, setItemsCost] = useState("");
  const [ack, setAck] = useState(false);
  // B-64: เก็บแค่ว่ากดโพสต์แล้วหรือยัง แล้วคำนวณ error ใหม่ทุกครั้งที่แก้ช่อง (เดิม error ค้างจนกดส่งอีกรอบ)
  const [tried, setTried] = useState(false);
  const [clockError, setClockError] = useState<{ key: string; msg: string }>();
  const [checking, setChecking] = useState(false);
  const create = useMutation(data.createRequest);
  const createJob = useMutation(data.createTask);
  // หน้าที่เคยเปิดถูกเก็บไว้ (ไม่ mount ใหม่) → URL เปลี่ยน (?category= / ?title=) ให้ตั้งค่าตาม URL ใหม่
  const urlKey = `${preset ?? ""}|${presetTitle}`;
  const [lastUrlKey, setLastUrlKey] = useState(urlKey);
  if (lastUrlKey !== urlKey) {
    setLastUrlKey(urlKey);
    setCategory(isCategory(preset) ? preset : null);
    setTitle(presetTitle);
    setBudget(null);
  }

  const form = category ? REQUEST_FORM[category] : null;
  const suggested = category ? suggestFee(category, { minutes, weight, floors, buyAtFront }) : undefined;
  // ราคาแนะนำ = จากเวลา/น้ำหนัก (ยกของ ต่อคิว งานอื่น) หรือราคากลางของหมวด
  const URGENT_EXTRA = 5;
  const suggestedFee = (suggested ?? form?.feeChips[0] ?? 10) + (urgency === "30m" ? URGENT_EXTRA : 0);
  // ขอยืมของ = ค่ายืม (ไม่บังคับ) · งานอื่น = ค่าหิ้วแบบเดียวกับทุกฟอร์ม (ให้คนรับงานเสนอราคา / ตั้งเอง · D-057)
  const runner = useRunnerFee(suggestedFee);
  const budget = budgetRaw ?? "";
  const budgetNum = budget.trim() ? Number(budget) : undefined;
  const itemsNum = itemsCost.trim() ? Number(itemsCost) : undefined;
  const verdict = useMemo(() => (category ? moderateRequest({ title, detail, category, budget: budgetNum }) : null), [title, detail, category, budgetNum]);
  const typed = title.trim().length + detail.trim().length > 0;
  // เลือกหมวดใหม่ = เริ่มค่าจ้างจากราคาแนะนำของหมวดนั้น
  const pickCategory = (c: RequestCategory | null) => {
    setCategory(c);
    setBudget(null);
    runner.setValue(null);
  };

  if (!category || !form) return <ErrandPicker onPick={pickCategory} />;
  // งานในมอ = เฉพาะคน มจธ. (บุคคลทั่วไปเปิดลิงก์ฟอร์มมาตรง ๆ → บอกให้ชัดแทนการให้กรอกจนจบแล้วโพสต์ไม่ได้)
  if (known && !guest && !caps.isKmutt) return <CampusOnly />;

  const cat = categoryOf(category);
  const isBorrow = category === "borrow";
  const isPrint = category === "print";
  // งานที่ต้องให้คนรับงานสำรองจ่ายค่าของ (ปริ้นคำนวณให้เอง)
  const needsItems = category === "buy" || (category === "queue" && buyAtFront) || (category === "other" && otherBuy);
  // งานที่คิดค่าจ้างตามเวลา → ถามเวลาที่ใช้ + เวลานัด
  const timed = category === "carry" || category === "queue" || category === "other";
  const pagesNum = Number(pages) || 0;
  const prodDef = PRINT_PRODUCTS.find((x) => x.key === product) ?? PRINT_PRODUCTS[0];
  const isDocPrint = isPrint && product === "doc";
  const size = prodDef.sizes.find((x) => x.key === sizeKey) ?? prodDef.sizes[0];
  const docPrint = printCost({ pages: pagesNum, perSheet, copies, color, binding, paper });
  // งานแบบชิ้น: ราคาต่อชิ้นตามขนาด · เอกสาร: คิดต่อหน้า
  const otherNum = Number(otherPrice) || 0;
  const isOtherPrint = isPrint && product === "other";
  const print = isDocPrint
    ? docPrint
    : isOtherPrint
      ? { printedPages: 1, perPage: otherNum, bindingEach: 0, perCopy: otherNum, total: otherNum * copies }
      : !size
        ? docPrint
        : { printedPages: 1, perPage: size.price, bindingEach: 0, perCopy: size.price, total: size.price * copies };
  const itemsTotal = isPrint ? print.total : needsItems ? (itemsNum ?? 0) : 0;
  const budgetOk = budgetNum !== undefined && Number.isInteger(budgetNum) && budgetNum >= 5 && budgetNum <= PRICE_CAP;
  const durationLabel = durationText(minutes);
  const titlePlaceholder = category === "other" ? OTHER_TITLE_PLACEHOLDER : form.titlePlaceholder;

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (title.trim().length < 4) next.title = "เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)";
    if (form.place?.required && place.trim().length < 2) next.place = form.place.required;
    if (isOtherPrint && detail.trim().length < 10) next.detail = "บอกรายละเอียดงานพิมพ์ให้ชัดขึ้น (อย่างน้อย 10 ตัวอักษร) เช่น ขนาด วัสดุ จำนวน";
    if (isOtherPrint && otherPrice.trim() && !(otherNum >= 1 && otherNum <= 2000)) next.items = "งบค่าพิมพ์โดยประมาณ ฿1–2,000 (หรือเว้นว่างไว้ตกลงในแชท)";
    if (isDocPrint && !(pagesNum >= 1 && pagesNum <= 500)) next.pages = "ใส่จำนวนหน้าในไฟล์ (1–500 หน้า)";
    else if (isPrint && print.total > 2000) next.pages = "ค่าปริ้นเกิน ฿2,000 — แบ่งเป็นหลายงาน";
    if (isPrint && fileLink.trim() && !/^https?:\/\/\S+$/i.test(fileLink.trim())) next.file = "ลิงก์ต้องขึ้นต้นด้วย https:// (หรือเว้นว่างแล้วส่งไฟล์ในแชท)";
    if (!isBorrow && !runner.ok) next.budget = runner.over ? `${category === "other" ? "ค่าจ้าง" : "ค่าหิ้ว"}สูงสุด ฿${PRICE_CAP} ต่องาน` : `${category === "other" ? "ค่าจ้าง" : "ค่าหิ้ว"}ขั้นต่ำ ฿10 (จำนวนเต็มบาท)`;
    else if (isBorrow && budgetNum !== undefined && !budgetOk) next.budget = `ราคาต้องอยู่ระหว่าง ฿5–${PRICE_CAP} (จำนวนเต็มบาท)`;
    if (needsItems && itemsNum === undefined) next.items = "ใส่งบค่าของ — คนรับงานต้องสำรองจ่ายก่อน";
    else if (needsItems && itemsNum !== undefined && (!Number.isFinite(itemsNum) || itemsNum < 1 || itemsNum > 2000)) next.items = "ค่าของโดยประมาณ ฿1–2,000";
    if (timed && startSet && !time) next.place ??= "เลือกเวลาเริ่มงาน หรือเปลี่ยนเป็น “ทันทีที่มีคนรับ”";
    if (clockError && clockError.key === `${startSet}|${startDay}|${time}`) next.place ??= clockError.msg;
    if (!ack) next.ack = "ติ๊กยืนยันกฎก่อนโพสต์";
    return next;
  };
  const errors: FormErrors = tried ? validate() : {};

  const submit = async () => {
    if (posted) return;
    setTried(true);
    let clock: string | undefined;
    if (timed && startSet && time && startDay === "today") {
      const [hh, mm] = time.split(":").map(Number);
      const now = new Date();
      if (hh * 60 + mm <= now.getHours() * 60 + now.getMinutes()) clock = "เวลาเริ่มผ่านไปแล้ว เลือกเวลาใหม่ หรือเปลี่ยนเป็น “พรุ่งนี้”";
    }
    setClockError(clock ? { key: `${startSet}|${startDay}|${time}`, msg: clock } : undefined);
    const next = validate();
    if (clock) next.place ??= clock;
    // บอกครบทุกช่องที่ขาดในครั้งเดียว (ช่องติ๊กยืนยันอยู่ท้ายฟอร์ม มักมองไม่เห็นตอนเลื่อนไปช่องแรก)
    const missing = (Object.keys(next) as (keyof FormErrors)[]).map((k) => MISSING_LABEL[k]);
    if (missing.length) return revealFirstError(`ยังขาด ${missing.length} อย่าง: ${missing.join(" · ")}`);
    if (verdict?.level === "block") return;
    setChecking(true);
    await new Promise((r) => setTimeout(r, 900));
    const point = points?.find((p) => p.id === pointId);
    const meet = { label: point?.name ?? "จุดนัดรับ", pointId };

    if (isBorrow) {
      const borrowDetail = [`ระยะเวลายืม ${borrowFor}`, detail.trim()].filter(Boolean).join(" · ");
      const res = await create.mutate({ category, title, detail: borrowDetail, place: meet, urgency, budget: budgetNum });
      setChecking(false);
      if (!res.ok) return;
      toast("ผ่านการคัดกรองอัตโนมัติ ประกาศขอยืมขึ้นบอร์ดแล้ว รอคนเสนอราคา", "success");
      setPosted(true);
      router.replace(`/request/${res.value.id}`);
      return;
    }

    const name = title.trim();
    const placeText = place.trim();
    const timeText = startSet && time ? `เริ่ม${startDay === "tomorrow" ? "พรุ่งนี้" : "วันนี้"} ${time} น. (เสร็จประมาณ ${endTime(time, minutes)} น.)` : undefined;
    let pickup: { label: string; pointId?: string } = meet;
    let dropoff: { label: string; pointId?: string } = meet;
    if (form.place?.role === "from") pickup = { label: placeText || (isPrint ? "ร้านถ่ายเอกสารที่ใกล้ที่สุด" : "ร้านไหนก็ได้ที่ใกล้ที่สุด") };
    if (form.place?.role === "to" && placeText) dropoff = { label: placeText };

    // สรุปสเปกงานใต้ชื่อรายการ ให้คนรับงานเห็นก่อนกดรับ
    const spec: (string | undefined)[] = [cat.label];
    if (category === "buy") spec.push(`ถ้าของหมด: ${OUT_OF_STOCK.find((o) => o.value === ifOut)?.label}`);
    if (category === "deliver") spec.push(`ขนาด${PARCEL_SIZES.find((x) => x.value === parcelSize)?.label}`);
    if (category === "deliver" && receiver.trim()) spec.push(`ผู้รับ: ${receiver.trim()}`);
    if (category === "carry")
      spec.push(
        `${WEIGHTS.find((w) => w.value === weight)?.label} (${WEIGHTS.find((w) => w.value === weight)?.hint.split(" — ")[0]})`,
        floors ? `ขึ้น/ลงบันได ${floors} ชั้น` : "ไม่ต้องขึ้นบันได",
        `ใช้เวลา ~${durationLabel}`,
        timeText,
      );
    if (category === "queue") spec.push(`รอคิว ~${durationLabel}`, timeText ?? "เริ่มทันทีที่รับงาน", buyAtFront ? "ถึงคิวแล้วซื้อ/ทำแทนได้เลย" : "ใกล้ถึงคิวทักให้คนฝากมาเอง");
    if (category === "other") spec.push(`ใช้เวลา ~${durationLabel}`, timeText, otherBuy ? "มีซื้อของ (คนรับงานสำรองจ่าย)" : undefined);
    const itemDetail = spec.filter(Boolean).join(" · ");

    const input: NewTaskInput & { print?: PrintMeta } = {
      kind: "custom",
      // หมวดที่เลือก → ชื่อประเภทงานที่ทุกหน้าแสดง (ฝากซื้อของ ปริ้นงาน …) แทน "ฝากอื่น ๆ"
      requestCategory: category,
      title: isPrint
        ? isDocPrint
          ? `${withPrintPrefix("ปริ้น", name, /^ปริ้น/)} (${pagesNum} หน้า${copies > 1 ? ` × ${copies} ชุด` : ""})`
          : `${withPrintPrefix("พิมพ์", name, /^(ปริ้น|พิมพ์)/)} (${prodDef.label}${size && !isOtherPrint ? ` ${size.label}` : ""}${copies > 1 ? ` × ${copies}` : ""})`
        : name,
      pickup,
      dropoff,
      items: isPrint
        ? [
            {
              name,
              qty: copies,
              price: print.perCopy,
              detail: `${cat.label}${isDocPrint ? "" : ` · ${prodDef.label}${size && !isOtherPrint ? ` ${size.label}` : ""}`} · ${isDocPrint ? "ค่าปริ้นต่อชุด" : "ราคาต่อชิ้น"}โดยประมาณ (คนรับงานสำรองจ่าย)`,
            },
          ]
        : [{ name, qty: 1, price: needsItems ? (itemsNum ?? 0) : 0, detail: needsItems ? `${itemDetail} · งบค่าของ (คนรับงานสำรองจ่าย)` : itemDetail }],
      ...runner.input,
      note: detail.trim() || undefined,
      waitMinutes: URGENCY_WAIT[urgency],
      ...(isPrint
        ? isDocPrint
          ? { print: { product: "doc" as const, paper, pages: pagesNum, perSheet, copies, color, duplex, binding, fileLink: fileLink.trim() || undefined } }
          : { print: { product, size: size?.label, pages: 1, perSheet: 1 as const, copies, color: true, duplex: false, binding: "none" as const, fileLink: fileLink.trim() || undefined } }
        : {}),
    };
    const res = await createJob.mutate(input);
    setChecking(false);
    if (!res.ok) return;
    setPosted(true);
    toast(runner.open ? "โพสต์งานแล้ว รอคนรับงานเสนอราคา — ยังไม่ต้องจ่ายจนเลือกข้อเสนอ" : "โพสต์งานแล้ว ใครว่างก็กดรับได้ — ยังไม่ต้องจ่ายจนกว่าจะมีคนรับ", "success");
    router.replace(`/tasks/${res.value.id}`);
  };

  const placeField = form.place ? (
    <Field label={form.place.label} htmlFor="rq-place" optional={!form.place.required} error={errors.place} hint={form.place.hint}>
      <Input id="rq-place" value={place} maxLength={80} onChange={(e) => setPlace(e.target.value)} placeholder={form.place.placeholder} aria-invalid={Boolean(errors.place)} />
    </Field>
  ) : null;

  return (
    <>
      <TopBar title={cat.label} subtitle={isBorrow ? "ประกาศขอยืม · คนที่มีของจะเสนอค่ายืมมา" : "ตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน"} backHref="/request/new" />
      <div className="flex flex-col gap-5 px-4 pb-action pt-1">
        <button type="button" onClick={() => pickCategory(null)} className="flex w-fit items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-sm shadow-pop-sm">
          <ArtGlyph emoji={campusEmoji(category)} className="size-7 rounded-full bg-cream text-[16px]" />
          {cat.label}
          <span className="text-orange-700">เปลี่ยน</span>
        </button>

        <FormSection title="รายละเอียดงาน">
          <Field label={form.titleLabel} htmlFor="rq-title" error={errors.title}>
            <Input id="rq-title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={titlePlaceholder} aria-invalid={Boolean(errors.title)} />
          </Field>
          {QUICK_TITLES[category] ? (
            <div className="-mt-2 flex flex-wrap gap-1.5" role="group" aria-label="ตัวอย่างหัวข้อ">
              {QUICK_TITLES[category]?.map((t) => (
                <Chip key={t} selected={title === t} onClick={() => setTitle(title === t ? "" : t)} className="h-8 px-3 text-[13px]">
                  {t}
                </Chip>
              ))}
            </div>
          ) : null}
          <Field
            label={isOtherPrint ? "รายละเอียดงานพิมพ์" : "รายละเอียด"}
            htmlFor="rq-detail"
            optional={!isOtherPrint}
            error={errors.detail}
            hint={isOtherPrint ? "ขนาด วัสดุ จำนวน สี ฯลฯ ยิ่งละเอียดยิ่งตกลงราคาง่าย" : form.detailHint}
          >
            <Textarea id="rq-detail" value={detail} maxLength={400} onChange={(e) => setDetail(e.target.value)} />
          </Field>
          <ModerationPreview verdict={verdict} typed={typed} />

          {category === "buy" ? <ChoiceChips label="ถ้าของหมด/ไม่ตรงที่บอก" value={ifOut} options={OUT_OF_STOCK} onChange={setIfOut} /> : null}

          {category === "deliver" ? <ChoiceChips label="ขนาดของ" value={parcelSize} options={PARCEL_SIZES.map((x) => ({ value: x.value, label: x.label }))} onChange={setParcelSize} /> : null}

          {category === "deliver" ? (
            <Field label="ชื่อผู้รับปลายทาง" htmlFor="rq-receiver" optional hint="ถ้าไม่ใช่คุณ คนรับงานจะได้ส่งถูกคน">
              <Input id="rq-receiver" value={receiver} maxLength={40} onChange={(e) => setReceiver(e.target.value)} placeholder="ชื่อเล่นก็ได้" />
            </Field>
          ) : null}

          {category === "carry" ? (
            <>
              <ChoiceChips label="หนักแค่ไหน" value={weight} options={WEIGHTS} onChange={setWeight} hint={WEIGHTS.find((w) => w.value === weight)?.hint} />
              <div className="flex items-center justify-between gap-3">
                <span>
                  <span className="block text-sm font-semibold">ขึ้น/ลงบันไดกี่ชั้น</span>
                  <span className="block text-xs text-ink-muted">ไม่มีลิฟต์ หรือของเข้าลิฟต์ไม่ได้ · 0 = ไม่ต้องขึ้นบันได</span>
                </span>
                <QtyStepper value={floors} min={0} max={10} onChange={setFloors} label="จำนวนชั้นบันได" />
              </div>
            </>
          ) : null}

          {timed ? (
            <div className="flex flex-col gap-2">
              <ChoiceChips
                label={category === "queue" ? "คาดว่าต้องรอคิวนานแค่ไหน" : "ใช้เวลาทำงานประมาณ"}
                value={customDur ? -1 : minutes}
                options={[...DURATION_OPTIONS.map((d) => ({ value: d.minutes as number, label: d.label })), { value: -1, label: "กำหนดเอง" }]}
                onChange={(v) => {
                  if (v === -1) {
                    setCustomDur(true);
                  } else {
                    setCustomDur(false);
                    setMinutes(v);
                  }
                }}
              />
              {customDur ? (
                <div className="flex items-center gap-2 rounded-2xl bg-white p-3 shadow-soft">
                  <Input
                    aria-label="ชั่วโมง"
                    inputMode="numeric"
                    className="w-20 text-center"
                    value={String(Math.floor(minutes / 60))}
                    onChange={(e) => setMinutes(Math.min(720, Math.max(15, (Number(sanitizeBaht(e.target.value, 2)) || 0) * 60 + (minutes % 60))))}
                  />
                  <span className="text-sm font-semibold">ชม.</span>
                  <Input
                    aria-label="นาที"
                    inputMode="numeric"
                    className="w-20 text-center"
                    value={String(minutes % 60)}
                    onChange={(e) => setMinutes(Math.min(720, Math.max(15, Math.floor(minutes / 60) * 60 + Math.min(59, Number(sanitizeBaht(e.target.value, 2)) || 0))))}
                  />
                  <span className="text-sm font-semibold">นาที</span>
                  <span className="ml-auto text-xs text-ink-muted">รวม {durationText(minutes)} (สูงสุด 12 ชม.)</span>
                </div>
              ) : null}
            </div>
          ) : null}

          {category === "other" ? (
            <ChoiceChips
              label="ต้องออกเงินซื้อของให้ไหม"
              value={otherBuy ? "yes" : "no"}
              options={[
                { value: "no", label: "ไม่ต้อง" },
                { value: "yes", label: "ต้องซื้อของ (ออกเงินก่อน)" },
              ]}
              onChange={(v) => setOtherBuy(v === "yes")}
              hint={otherBuy ? "ใส่งบค่าของในหัวข้อค่าใช้จ่าย · คนรับงานสำรองจ่ายแล้วส่งรูปใบเสร็จ ระบบคืนส่วนต่างให้" : undefined}
            />
          ) : null}

          {category === "queue" ? (
            <ChoiceChips
              label="ใกล้ถึงคิวแล้วให้ทำอะไร"
              value={buyAtFront ? "do" : "call"}
              options={[
                { value: "call", label: "ทักให้ฉันมาเอง" },
                { value: "do", label: "ซื้อ/ทำแทนได้เลย" },
              ]}
              onChange={(v) => setBuyAtFront(v === "do")}
              hint="คิวที่ต้องใช้บัตร/ตัวจริง (เช่น กองทะเบียน) คนรับงานต่อคิวให้ได้อย่างเดียว ถึงคิวคุณต้องไปยื่นเอง"
            />
          ) : null}

          {isPrint ? (
            <>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold">พิมพ์อะไร</span>
                <div role="radiogroup" aria-label="ชนิดงานพิมพ์" className="grid grid-cols-3 gap-1.5">
                  {PRINT_PRODUCTS.map((x) => (
                    <button
                      key={x.key}
                      type="button"
                      role="radio"
                      aria-checked={product === x.key}
                      onClick={() => (setProduct(x.key), setSizeKey(""))}
                      className={cn(
                        "press flex flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-center outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                        product === x.key ? "bg-orange-50 ring-2 ring-orange-500" : "bg-white shadow-soft",
                      )}
                    >
                      <ArtGlyph emoji={x.emoji} className="text-[22px]" />
                      <span className="text-[13px] font-semibold leading-tight text-ink">{x.label}</span>
                    </button>
                  ))}
                </div>
                <p className="text-xs text-ink-muted">{prodDef.hint}</p>
              </div>

              {isDocPrint ? (
                <>
                  <ChoiceChips
                    label="ขนาดกระดาษ"
                    value={paper}
                    options={[
                      { value: "a4" as PrintPaper, label: `A4 · ${baht(PRICING.print.paper.a4.bw)}–${baht(PRICING.print.paper.a4.color)}/หน้า` },
                      { value: "a3" as PrintPaper, label: `A3 · ${baht(PRICING.print.paper.a3.bw)}–${baht(PRICING.print.paper.a3.color)}/หน้า` },
                    ]}
                    onChange={setPaper}
                  />
                  <Field label="จำนวนหน้าในไฟล์" htmlFor="rq-pages" error={errors.pages} hint="ดูเลขหน้าสุดท้ายใน PDF / จำนวนสไลด์ทั้งหมด">
                    <Input id="rq-pages" inputMode="numeric" value={pages} onChange={(e) => setPages(sanitizeBaht(e.target.value, 3))} placeholder="เช่น 24" aria-invalid={Boolean(errors.pages)} />
                  </Field>
                  <ChoiceChips
                    label="สี"
                    value={color ? "color" : "bw"}
                    options={[
                      { value: "bw", label: `ขาวดำ ${baht(PRICING.print.paper[paper].bw)}/หน้า` },
                      { value: "color", label: `สี ${baht(PRICING.print.paper[paper].color)}/หน้า` },
                    ]}
                    onChange={(v) => setColor(v === "color")}
                  />
                  <ChoiceChips
                    label="พิมพ์"
                    value={duplex ? "duplex" : "single"}
                    options={[
                      { value: "single", label: "หน้าเดียว" },
                      { value: "duplex", label: "หน้า-หลัง (ประหยัดกระดาษ)" },
                    ]}
                    onChange={(v) => setDuplex(v === "duplex")}
                  />
                  <ChoiceChips
                    label="สไลด์ต่อ 1 หน้ากระดาษ"
                    value={perSheet}
                    options={PER_SHEET.map((n) => ({ value: n, label: n === 1 ? "1 (ปกติ)" : `${n} สไลด์` }))}
                    onChange={setPerSheet}
                    hint={perSheet > 1 && pagesNum ? `${pagesNum} สไลด์ → พิมพ์ ${print.printedPages} หน้า` : "ชีทเลกเชอร์นิยม 2–4 สไลด์ต่อหน้า"}
                  />
                  <ChoiceChips label="เข้าเล่ม" value={binding} options={BINDINGS} onChange={setBinding} />
                </>
              ) : isOtherPrint ? (
                <div className="flex flex-col gap-3">
                  <Notice tone="info" title="ตกลงราคากันเอง">
                    งานแบบนี้ไม่มีราคากลาง บอกรายละเอียดด้านบนให้ครบ แล้วคุยราคากับคนรับงานในแชทก่อนเริ่มพิมพ์
                  </Notice>
                  <Field label="งบค่าพิมพ์โดยประมาณ (บาท)" htmlFor="rq-other-price" optional error={errors.items} hint="ไม่รู้ราคาก็เว้นว่างได้ · ถ้าใส่ คนรับงานจ่ายตามใบเสร็จจริงไม่เกินงบนี้">
                    <BahtInput id="rq-other-price" value={otherPrice} onChange={setOtherPrice} placeholder="เช่น 120" aria-invalid={Boolean(errors.items) || undefined} />
                  </Field>
                </div>
              ) : (
                <ChoiceChips
                  label="ขนาด"
                  value={size?.key ?? ""}
                  options={prodDef.sizes.map((x) => ({ value: x.key, label: `${x.label} · ${baht(x.price)}` }))}
                  onChange={setSizeKey}
                  hint="ราคาต่อ 1 ชิ้น/ชุดโดยประมาณ · คนรับงานสำรองจ่ายตามใบเสร็จร้านจริง"
                />
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold">{isDocPrint ? "จำนวนชุด" : "จำนวนชิ้น"}</span>
                <QtyStepper value={copies} min={1} max={isDocPrint ? 30 : 20} onChange={setCopies} label={isDocPrint ? "จำนวนชุด" : "จำนวนชิ้น"} />
              </div>
              <Field label="ลิงก์ไฟล์" htmlFor="rq-file" optional error={errors.file} hint="Google Drive/OneDrive ที่เปิดให้คนมีลิงก์ดูได้ · ไม่ใส่ = ส่งไฟล์ในแชทหลังมีคนรับงาน">
                <Input
                  id="rq-file"
                  type="url"
                  inputMode="url"
                  value={fileLink}
                  maxLength={300}
                  onChange={(e) => setFileLink(e.target.value)}
                  placeholder="https://drive.google.com/…"
                  aria-invalid={Boolean(errors.file)}
                />
              </Field>
            </>
          ) : null}

          {isBorrow ? <ChoiceChips label="ยืมนานแค่ไหน" value={borrowFor} options={BORROW_FOR.map((b) => ({ value: b, label: b }))} onChange={setBorrowFor} /> : null}
        </FormSection>

        <FormSection title="ที่ไหน เมื่อไร">
          {form.place?.role === "from" ? placeField : null}
          <PickupPointPicker id="rq-point" value={pointId} onChange={setPointId} label={form.pointLabel} />
          {form.place?.role === "to" ? placeField : null}
          {timed ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold">{category === "queue" ? "เริ่มต่อคิวเมื่อไร" : "เริ่มทำงานเมื่อไร"}</span>
              <div role="radiogroup" aria-label="เวลาเริ่ม" className="flex gap-2">
                <Chip role="radio" selected={!startSet} onClick={() => (setStartSet(false), setTime(""))} className="flex-1 justify-center">
                  ทันทีที่มีคนรับ
                </Chip>
                <Chip role="radio" selected={startSet} onClick={() => setStartSet(true)} className="flex-1 justify-center">
                  กำหนดเวลาเริ่ม
                </Chip>
              </div>
              {startSet ? (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-3 shadow-soft">
                  <div role="radiogroup" aria-label="วันที่เริ่ม" className="flex gap-1.5">
                    {(["today", "tomorrow"] as const).map((dd) => (
                      <Chip key={dd} role="radio" selected={startDay === dd} onClick={() => setStartDay(dd)} className="h-9 px-3">
                        {dd === "today" ? "วันนี้" : "พรุ่งนี้"}
                      </Chip>
                    ))}
                  </div>
                  <Input id="rq-time" aria-label="เวลาเริ่ม" type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-36" />
                  <span className="text-xs text-ink-muted">{time ? `ทำ ${durationText(minutes)} · เสร็จประมาณ ${endTime(time, minutes)} น.` : "เลือกเวลาที่ต้องการให้เริ่ม"}</span>
                </div>
              ) : null}
            </div>
          ) : null}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">ต้องการภายใน</legend>
            <div className="flex gap-2" role="radiogroup">
              {URGENCY_OPTIONS.map((u) => (
                <Chip key={u.key} role="radio" selected={urgency === u.key} onClick={() => setUrgency(u.key)} className="flex-1 justify-center">
                  {u.short}
                </Chip>
              ))}
            </div>
            <p className="text-xs text-ink-muted">{`บอกคนรับงานว่าต้องการ${urgencyOf(urgency).label} · โพสต์อยู่บนบอร์ดจนกว่าจะมีคนรับหรือคุณยกเลิก`}</p>
          </fieldset>
        </FormSection>

        <FormSection title={isBorrow ? "ค่ายืม" : "ค่าใช้จ่าย"}>
          {isBorrow ? (
            <>
              <Field label="ค่ายืมที่ให้ได้" htmlFor="rq-budget" optional error={errors.budget} hint={`ไม่ใส่ก็ได้ · ไม่เกิน ฿${PRICE_CAP} จำนวนเต็มบาท`}>
                <BahtInput id="rq-budget" value={budget} onChange={setBudget} placeholder="เช่น 30" aria-invalid={Boolean(errors.budget) || undefined} />
              </Field>
              <div className="-mt-2 flex flex-col gap-1.5">
                <div className="flex flex-wrap gap-2" role="group" aria-label="ค่ายืมที่ใช้กันบ่อย">
                  {form.feeChips.map((v) => (
                    <Chip key={v} selected={budget === String(v)} onClick={() => setBudget(budget === String(v) ? "" : String(v))}>
                      {baht(v)}
                    </Chip>
                  ))}
                </div>
                <p className="text-xs text-ink-muted">ค่ายืมที่ใช้กันบ่อย · คนที่มีของจะเสนอค่ายืมมาเอง แล้วคุณเลือกข้อเสนอที่ถูกใจ</p>
              </div>
            </>
          ) : (
            <RunnerFeeField
              id="rq-budget"
              fee={runner}
              wage={category === "other"}
              tried={Boolean(errors.budget)}
              basis={urgency === "30m" ? `${form.feeHint} · งานด่วน +${baht(URGENT_EXTRA)}` : form.feeHint}
            />
          )}
          {needsItems ? (
            <Field
              label={category === "buy" ? "งบค่าของ (ไม่เกิน)" : "งบค่าของที่ให้ซื้อ (ไม่เกิน)"}
              htmlFor="rq-items"
              error={errors.items}
              hint="จำนวนเต็มบาท · คนรับงานสำรองจ่ายตามใบเสร็จจริงไม่เกินงบนี้ รวมในยอดที่คุณจ่าย (ระบบถือเงินไว้)"
            >
              <BahtInput id="rq-items" value={itemsCost} onChange={setItemsCost} placeholder="เช่น 60" aria-invalid={Boolean(errors.items) || undefined} />
            </Field>
          ) : null}
        </FormSection>

        {category === "other" ? (
          <Notice tone="info" title="งานฝีมือหรืองานที่ใช้ทักษะ?">
            เช่น ถ่ายรูป ออกแบบ ทำสไลด์ สอนพิเศษ — เหมาะกับการโพสต์หาฟรีแลนซ์มากกว่า ฟอร์มนี้ใช้กับงานฝากทั่วไปในมอ{" "}
            <Link href="/freelance/post" className="font-semibold text-orange-700 underline underline-offset-2">
              ไปโพสต์หาฟรีแลนซ์
            </Link>
          </Notice>
        ) : null}

        <Notice tone="info" title="หลังกดโพสต์">
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            {isBorrow ? (
              <>
                <li>ประกาศขึ้นบอร์ด คนที่มีของจะเสนอค่ายืมมาให้เทียบ</li>
                <li>{form.step}</li>
                <li>ได้ของแล้วกด “ได้รับของแล้ว” เงินจึงโอนให้คนให้ยืม</li>
              </>
            ) : (
              <>
                <li>ขึ้นบอร์ดทันที คนแรกที่กดรับได้งานในราคาที่คุณตั้ง — ยังไม่ต้องจ่าย</li>
                <li>มีคนรับแล้ว ชำระผ่านแอป (ระบบถือเงินไว้ก่อน)</li>
                <li>{form.step}</li>
                <li>งานเสร็จแล้วกด “ได้รับของแล้ว” เงินจึงโอนให้คนรับงาน</li>
              </>
            )}
          </ol>
        </Notice>
        <RuleAck id="rq-ack" checked={ack} onChange={setAck} error={errors.ack}>
          {isBorrow ? "ยืนยันว่าไม่ใช่ของต้องห้าม จะคืนตามนัด และจะตกลงราคาผ่านแอปเท่านั้น" : "ยืนยันว่าไม่ใช่สินค้าต้องห้าม งานทุจริตการศึกษา และจะจ่ายผ่านแอปหลังมีคนรับงานเท่านั้น"}
        </RuleAck>
        {!isBorrow ? (
          <FeeSummary
            rows={[
              ...(isPrint
                ? [
                    [
                      isDocPrint
                        ? `ค่าปริ้น ${paper.toUpperCase()} ${print.printedPages} หน้า × ${baht(print.perPage)}${copies > 1 ? ` × ${copies} ชุด` : ""}`
                        : `${prodDef.label} ${size?.label ?? ""}${copies > 1 ? ` × ${copies} ชิ้น` : ""}`,
                      print.printedPages * print.perPage * copies,
                    ] as [string, number],
                    ...(print.bindingEach ? [[`${BINDING_TEXT[binding]}${copies > 1 ? ` × ${copies}` : ""}`, print.bindingEach * copies] as [string, number]] : []),
                  ]
                : needsItems
                  ? [["งบค่าของ (สูงสุด)", itemsNum ?? null] as [string, number | null]]
                  : []),
              [category === "other" ? "ค่าจ้าง" : "ค่าหิ้ว", runner.row],
            ]}
            total={needsItems && itemsNum === undefined ? null : runner.total(itemsTotal)}
            note={runner.ok && needsItems && itemsNum === undefined ? "ใส่งบค่าของด้านบนก่อน แล้วยอดรวมจะขึ้นที่นี่" : undefined}
          />
        ) : null}
      </div>
      <StickyAction>
        <Button size="lg" className="w-full" onClick={submit} loading={create.pending || createJob.pending || posted} disabled={verdict?.level === "block"}>
          {verdict?.level === "block"
            ? "แก้ข้อความก่อนโพสต์"
            : isBorrow
              ? "โพสต์ประกาศขอยืม"
              : !runner.ok
                ? category === "other"
                  ? `ใส่ค่าจ้างก่อน (ขั้นต่ำ ฿${FEE_MIN})`
                  : FEE_MISSING_LABEL
                : isDocPrint && !(pagesNum >= 1)
                  ? "ใส่จำนวนหน้าก่อน"
                  : needsItems && itemsNum === undefined
                    ? "โพสต์งาน"
                    : runner.postLabel(itemsTotal)}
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

/** ปุ่มเลือกค่าเดียวแบบเม็ด (ใช้ในฟอร์มคำขอ) */
function ChoiceChips<T extends string | number>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  hint?: string;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-semibold">{label}</legend>
      <div role="radiogroup" className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip key={String(o.value)} role="radio" selected={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </Chip>
        ))}
      </div>
      {hint ? <p className="text-xs text-ink-muted">{hint}</p> : null}
    </fieldset>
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
  // ?edit=1 จากเมนู ⋯ ในงานของฉัน → เปิดแก้ไขทันที
  const sp = useSearchParams();
  const [editing, setEditing] = useState(sp.get("edit") === "1");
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
  if (!req)
    return (
      <>
        <TopBar title="คำขอ" backHref="/" />
        <EmptyState goose="error" title="ไม่พบคำขอนี้" />
      </>
    );

  const active = (offers ?? []).filter((o) => o.status === "active").sort((a, b) => a.price - b.price);
  const others = (offers ?? []).filter((o) => o.status !== "active" && o.status !== "superseded");
  const userOf = (uid: string) => users?.find((u) => u.id === uid);
  const threadFor = (o: Offer) => threads?.find((t) => t.id === o.threadId);
  const cat = categoryOf(req.category);
  const meta = REQUEST_STATUS_META[req.status];
  // ประกาศขอยืมของ: อีกฝ่ายคือ "ผู้ให้ยืม" ราคาคือ "ค่ายืม" (ไม่ใช่คนรับงาน/ค่าหิ้ว)
  const borrow = req.category === "borrow";
  const other = borrow ? "ผู้ให้ยืม" : "คนรับงาน";

  const doAccept = async () => {
    if (!confirm) return;
    const res = await accept.mutate(confirm.id);
    setConfirm(null);
    if (!res.ok) return;
    toast(borrow ? "เลือกผู้ให้ยืมแล้ว ชำระเพื่อนัดรับของ" : "เลือกคนรับงานแล้ว ชำระเพื่อให้เริ่มงาน", "success");
    router.push(`/checkout?task=${res.value.id}`);
  };

  return (
    <>
      <TopBar title="คำขอของฉัน" subtitle={cat.label} backHref="/tasks?tab=mine" />
      <div className="flex flex-col gap-5 px-4 pb-10 pt-1">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-2">
            <ArtTile emoji={campusEmoji(req.category)} className="size-9 rounded-xl" artClassName="size-7" />
            <span className="text-sm text-ink-muted">{cat.label}</span>
            <Badge tone={meta.tone} className="ml-auto">
              {meta.label}
            </Badge>
          </div>
          <h2 className="text-lg font-semibold leading-snug">{req.title}</h2>
          {req.editedAt ? (
            <Badge tone="sun" size="sm" className="w-fit">
              แก้ไขแล้ว · {timeAgo(req.editedAt)}
            </Badge>
          ) : null}
          {req.detail ? (
            <p className="text-sm text-ink-soft" translate="no">
              {req.detail}
            </p>
          ) : null}
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <Meta icon={<MapPin aria-hidden />} label="นัดเจอ" value={req.place.label} />
            <Meta icon={<Clock3 aria-hidden />} label={urgencyOf(req.urgency).label} value={req.status === "open" ? timeLeft(req.expiresAt, now) : "—"} />
            <Meta icon={<Wallet aria-hidden />} label={borrow ? "ค่ายืมที่ให้ได้" : "งบ"} value={req.budget ? baht(req.budget) : `ให้${other}เสนอ`} />
            <Meta icon={<Sparkles aria-hidden />} label="โพสต์เมื่อ" value={timeAgo(req.createdAt)} />
          </dl>
        </Card>

        {req.status === "open" ? (
          <section className="flex flex-col gap-3" aria-live="polite">
            {active.length === 0 ? (
              <Card className="flex flex-col gap-1 overflow-hidden p-4">
                <MyGooseWalker track="user" label={`ห่านเดินไปมารอข้อเสนอจาก${other}`} />
                <p className="text-center font-semibold">กำลังรอข้อเสนอจาก{borrow ? "คนที่มีของ" : "คนรับงาน"}…</p>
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
                <p className="text-center text-xs text-ink-muted">
                  เรียงจาก{borrow ? "ค่ายืม" : "ราคา"}ถูกสุด · ต่อราคาได้ในแชท {other}จะส่งการ์ดใหม่มาให้กดยอมรับ
                </p>
              </>
            )}
          </section>
        ) : null}

        {req.status === "matched" && req.taskId ? <MatchedBlock req={req} offers={offers ?? []} userName={(u) => userOf(u)?.name} other={other} /> : null}

        {req.status === "expired" ? (
          <Card className="flex flex-col items-center gap-2 p-5 text-center">
            <Goose state="empty" size={110} decorative />
            <p className="font-semibold">หมดเวลาแล้ว ยังไม่ได้เลือกใคร</p>
            <p className="text-sm text-ink-muted">
              ขยายเวลา หรือเพิ่ม{borrow ? "ค่ายืม" : "งบ"}ให้{borrow ? "คนที่มีของ" : "คนรับงาน"}สนใจมากขึ้น
            </p>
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
          <div className="grid grid-cols-2 gap-2">
            <Button variant="soft" onClick={() => setEditing(true)}>
              <PencilLine aria-hidden /> แก้ไขประกาศ
            </Button>
            <Button variant="secondary" className="border-red-100 bg-red-100 text-red-700 hover:bg-red-100" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden /> ลบประกาศ
            </Button>
          </div>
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

      {editing && req.status === "open" ? <EditRequestSheet req={req} activeOffers={active.length} onClose={() => setEditing(false)} /> : null}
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
                <SheetTitle>
                  เลือก{userOf(confirm.antId)?.name ?? other} {borrow ? "ค่ายืม " : ""}
                  {baht(confirm.price)}?
                </SheetTitle>
                <SheetDescription>
                  {other}คนนี้รับผิดชอบ{borrow ? "การให้ยืม" : "งาน"}แล้ว ข้อเสนออื่นปิดอัตโนมัติ · ชำระ (DEMO) แล้วระบบถือเงินไว้ จนคุณกด “ได้รับของแล้ว” จึงโอนให้{other}
                </SheetDescription>
              </div>
              <OfferCard offer={confirm} ant={userOf(confirm.antId)} mode="plain" />
              <DemoBanner />
              <Button size="lg" onClick={doAccept} loading={accept.pending}>
                ยืนยัน · ไปหน้าชำระเงิน (ยังไม่ตัดเงิน)
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

/** แก้ประกาศที่ยังเปิดรับข้อเสนอ — บันทึกแล้วข้อเสนอเดิมปิดทั้งหมด (D-071) */
function EditRequestSheet({ req, activeOffers, onClose }: { req: ServiceRequest; activeOffers: number; onClose: () => void }) {
  const [title, setTitle] = useState(req.title);
  const [detail, setDetail] = useState(req.detail);
  const [budget, setBudget] = useState(req.budget ? String(req.budget) : "");
  const save = useMutation(data.updateRequest);
  const borrow = req.category === "borrow";
  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        <SheetTitle>แก้ไขประกาศ</SheetTitle>
        <SheetDescription>บันทึกแล้วประกาศขึ้นป้าย “แก้ไขแล้ว”{activeOffers ? ` และข้อเสนอเดิม ${activeOffers} รายการจะถูกปิด` : ""} — คนเสนอต้องดูรายละเอียดใหม่แล้วเสนออีกครั้ง</SheetDescription>
        <form
          className="flex flex-col gap-4 py-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await save.mutate(req.id, { title, detail, budget: Number(budget) || undefined });
            if (!res.ok) return;
            toast(activeOffers ? `แก้ไขแล้ว · ปิดข้อเสนอเดิม ${activeOffers} รายการ` : "แก้ไขประกาศแล้ว", "success");
            onClose();
          }}
        >
          <Field label="หัวข้อ" htmlFor="er-title">
            <Input id="er-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
          </Field>
          <Field label="รายละเอียด" htmlFor="er-detail" optional>
            <Textarea id="er-detail" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={400} className="min-h-24" />
          </Field>
          <Field label={borrow ? "ค่ายืมที่ให้ได้ (บาท)" : "งบ (บาท)"} htmlFor="er-budget" optional hint="เว้นว่าง = ให้อีกฝ่ายเสนอราคา">
            <BahtInput id="er-budget" value={budget} onChange={setBudget} />
          </Field>
          <Button type="submit" size="lg" loading={save.pending} disabled={title.trim().length < 4}>
            บันทึกและอัปเดตประกาศ
          </Button>
        </form>
      </SheetContent>
    </Sheet>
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

function MatchedBlock({ req, offers, userName, other }: { req: ServiceRequest; offers: Offer[]; userName: (id: string) => string | undefined; other: string }) {
  const { data: task } = useQuery(req.taskId ? `task:${req.taskId}` : null, () => data.getTask(req.taskId ?? ""));
  const o = offers.find((x) => x.id === req.acceptedOfferId);
  if (!task || !o) return <ListSkeleton rows={1} />;
  const unpaid = task.status === "awaiting_payment";
  return (
    <Card tone="grass" className="flex items-center gap-3 p-4">
      <Goose state="success" size={64} decorative />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">
          เลือก{userName(o.antId) ?? other}แล้ว · {baht(o.price)}
        </p>
        <p className="text-sm text-ink-soft">{unpaid ? `ตกลงกับ${other}แล้ว · ชำระ (DEMO) เพื่อ${req.category === "borrow" ? "นัดรับของ" : "ให้เริ่มงาน"}` : "งานเริ่มแล้ว ติดตามสถานะได้เลย"}</p>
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

export function MyRequestsList({
  limit,
  onlyActive = false,
  empty = false,
  closedOnly = false,
}: {
  limit?: number;
  onlyActive?: boolean;
  empty?: boolean;
  /** ประวัติ: เฉพาะคำขอที่ปิดแล้ว (ที่ยังเปิดอยู่นับเป็นงานที่กำลังดำเนินการ) */ closedOnly?: boolean;
}) {
  const remove = useMutation(data.cancelRequest);
  const { data: reqs, loading } = useQuery("my-requests", () => data.listMyRequests());
  const { data: offers } = useQuery("all-offers", async () => {
    const list = await data.listMyRequests();
    const all = await Promise.all(list.map((r) => data.listOffers(r.id)));
    return all.flat();
  });
  if (loading && !reqs) return <ListSkeleton rows={2} />;
  let list = (reqs ?? []).filter((r) => r.status !== "removed");
  if (onlyActive) list = list.filter((r) => r.status === "open");
  if (closedOnly) list = list.filter((r) => r.status !== "open");
  if (limit) list = list.slice(0, limit);
  if (!list.length)
    return empty ? (
      <EmptyState
        goose="empty"
        title="ไม่มีประกาศขอยืมที่เปิดอยู่"
        description="ต้องการยืมอะไร ประกาศไว้ให้คนที่มีของเสนอค่ายืม"
        action={
          <Button asChild>
            <Link href="/request/new?category=borrow">ประกาศขอยืม</Link>
          </Button>
        }
      />
    ) : null;
  return (
    <ul className="flex flex-col gap-2">
      {list.map((r) => {
        const meta = REQUEST_STATUS_META[r.status];
        const cat = categoryOf(r.category);
        const count = offers?.filter((o) => o.requestId === r.id && o.status === "active").length ?? 0;
        return (
          <li key={r.id} className="flex items-center rounded-2xl border border-ink/5 bg-white pr-1.5 shadow-soft">
            <Link href={`/request/${r.id}`} className="press flex min-w-0 flex-1 items-center gap-3 rounded-2xl p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
              <ArtTile emoji={taskEmoji({ kind: "custom", requestCategory: r.category })} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{r.title}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {r.status === "open" ? (count ? `${count} ข้อเสนอ · แตะเพื่อเทียบราคา` : r.category === "borrow" ? "รอข้อเสนอจากคนที่มีของ" : "รอข้อเสนอจากคนรับงาน") : cat.label}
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
            {r.status === "open" ? (
              <RowMenu
                title={r.title}
                editHref={`/request/${r.id}?edit=1`}
                editNote={`แก้แล้วประกาศอัปเดตทันที${count ? ` · ข้อเสนอเดิม ${count} รายการจะถูกปิด` : ""} คนเสนอต้องดูรายละเอียดใหม่ก่อนเสนอ`}
                deleteLabel="ลบประกาศ"
                deleteDescription="ประกาศหายจากบอร์ด ข้อเสนอทั้งหมดปิดอัตโนมัติ · ลบแล้วกู้คืนไม่ได้"
                onDelete={async () => {
                  const ok = (await remove.mutate(r.id)).ok;
                  if (ok) toast("ลบประกาศแล้ว", "success");
                  return ok;
                }}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
