"use client";

import { usePageTitle } from "@/lib/use-page-title";
import { say } from "@/lib/i18n/say";
import { kindOfStore, menuKindOf, NOTE_PLACEHOLDER, quickNotesFor } from "@/lib/menu-kind";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Flame, Package, TriangleAlert } from "lucide-react";
import { data, useMutation, useQuery, type CartLineOption, type MenuOptionGroup } from "@/lib/data";
import { nextOpenLabel } from "@/lib/store-hours";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { TONE_SOFT_BG } from "@/lib/services";
import { useCapabilities } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { PageSkeleton } from "@/components/ui/skeleton";
import { FoodArt } from "@/components/ui/thumb-art";
import { EmojiArt } from "@/components/ui/market-art";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";
import { FavoriteButton } from "@/features/food/favorite-button";

function OptionGroup({ group, selected, onToggle, error }: { group: MenuOptionGroup; selected: string[]; onToggle: (optionId: string) => void; error?: boolean }) {
  const single = group.max === 1;
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={error ? `${group.id}-err` : undefined}>
      <legend className="mb-2 flex w-full items-center justify-between gap-2">
        <span className="text-base font-bold text-ink">{group.name}</span>
        <Badge tone={group.required ? (error ? "red" : "orange") : "neutral"} size="sm">
          {group.required ? (group.max > 1 ? `ต้องเลือก · สูงสุด ${group.max}` : "ต้องเลือก 1") : `เลือกได้สูงสุด ${group.max}`}
        </Badge>
      </legend>
      {group.options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            role={single ? "radio" : "checkbox"}
            aria-checked={on}
            onClick={() => onToggle(o.id)}
            className={cn("flex min-h-13 items-center gap-3 rounded-lg border px-4 py-2 text-left", on ? "border-orange-500 bg-orange-50" : "border-line bg-white")}
          >
            <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center border border-line", single ? "rounded-full" : "rounded-[8px]", on ? "bg-orange-500" : "bg-white")}>
              {on ? single ? <span className="size-2.5 rounded-full bg-ink" /> : <Check className="size-4" strokeWidth={3.5} /> : null}
            </span>
            <span className="flex-1 font-medium text-ink">{o.name}</span>
            <span className="text-sm text-ink-muted">{o.price ? `+${baht(o.price)}` : group.required ? "ราคาปกติ" : "ไม่คิดเพิ่ม"}</span>
          </button>
        );
      })}
      {error ? (
        <p id={`${group.id}-err`} role="alert" className="text-sm font-medium text-red-700">
          กรุณาเลือก{group.name}
        </p>
      ) : null}
    </fieldset>
  );
}

/** ตัวเลือกแบบชิปกลม (หน้าสินค้าของร้านนักศึกษา) */
function ChipGroup({ group, selected, onToggle, error }: { group: MenuOptionGroup; selected: string[]; onToggle: (optionId: string) => void; error?: boolean }) {
  const single = group.max === 1;
  return (
    <fieldset className="flex flex-col gap-2.5" aria-describedby={error ? `${group.id}-err` : undefined}>
      <legend className="mb-2 flex w-full items-baseline justify-between gap-2">
        <span className="text-base font-bold text-ink">{group.name}</span>
        <span className={cn("text-xs font-medium", error ? "text-red-700" : "text-ink-muted")}>
          {group.required ? (group.max > 1 ? `ต้องเลือก · สูงสุด ${group.max}` : "ต้องเลือก 1") : `เลือกได้สูงสุด ${group.max}`}
        </span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {group.options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <button
              key={o.id}
              type="button"
              role={single ? "radio" : "checkbox"}
              aria-checked={on}
              onClick={() => onToggle(o.id)}
              className={cn(
                "press min-h-11 rounded-full border-2 px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink",
              )}
            >
              {o.name}
              {o.price ? <span className={cn("ml-1.5 text-xs font-medium", on ? "text-[rgb(255_255_255/0.75)]" : "text-ink-muted")}>+{baht(o.price)}</span> : null}
            </button>
          );
        })}
      </div>
      {error ? (
        <p id={`${group.id}-err`} role="alert" className="text-sm font-medium text-red-700">
          กรุณาเลือก{group.name}
        </p>
      ) : null}
    </fieldset>
  );
}

/** ปุ่มลัดสั่งพิเศษ — กดแล้วเติมลงในช่องรายละเอียด (กดซ้ำ = เอาออก) */

export function ItemScreen() {
  const router = useRouter();
  const search = useSearchParams();
  const roundId = search.get("round");
  const { storeId, itemId } = useParams<{ storeId: string; itemId: string }>();
  const { data: item, loading } = useQuery(`item:${itemId}`, () => data.getMenuItem(itemId));
  const { data: store } = useQuery(`store:${storeId}`, () => data.getStore(storeId));
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { me, caps, known, guest } = useCapabilities();
  const outsider = known && !guest && !caps.isKmutt;
  const { data: cartStore } = useQuery(cart?.storeId && cart.storeId !== storeId ? `store:${cart.storeId}` : null, () => data.getStore(cart?.storeId ?? ""));
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [more, setMore] = useState(false);
  const [extras, setExtras] = useState<string[]>([]);
  const add = useMutation(data.addToCart);

  usePageTitle(item?.name);
  if (loading && !item) return <PageSkeleton />;
  if (!item || item.storeId !== storeId)
    return (
      <>
        <TopBar title="เมนู" backHref="/food" />
        <EmptyState goose="error" title="ไม่พบเมนูนี้" />
      </>
    );

  const options: CartLineOption[] = item.optionGroups.flatMap((g) =>
    (selected[g.id] ?? []).map((oid) => {
      const o = g.options.find((x) => x.id === oid)!;
      return { groupId: g.id, optionId: o.id, name: o.name, price: o.price };
    }),
  );
  // ของเพิ่มจากปุ่มสั่งพิเศษที่คิดเงิน → นับเป็นตัวเลือกของรายการ (ราคาเพิ่มต่อชิ้น)
  const extraOptions: CartLineOption[] = item.custom
    ? []
    : quickNotesFor(item.name, menuKindOf(item.name, item.art, item.section), item.optionGroups)
        .filter((c) => c.price && extras.includes(c.label))
        .map((c) => ({ groupId: "extra", optionId: c.label, name: c.label, price: c.price ?? 0 }));
  const allOptions = [...options, ...extraOptions];
  const unit = item.price + allOptions.reduce((s, o) => s + o.price, 0);
  const missing = item.optionGroups.filter((g) => g.required && !selected[g.id]?.length);
  // "เมนูอื่น ๆ (เขียนเอง)" ต้องบอกว่าอยากได้อะไร (D-090)
  const needNote = Boolean(item.custom) && note.trim().length < 3;

  const toggle = (g: MenuOptionGroup, oid: string) =>
    setSelected((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.max === 1) return { ...prev, [g.id]: [oid] };
      if (cur.includes(oid)) return { ...prev, [g.id]: cur.filter((x) => x !== oid) };
      if (cur.length >= g.max) return prev;
      return { ...prev, [g.id]: [...cur, oid] };
    });

  // ปุ่มลัด/ตัวอย่างข้อความให้ตรงกับประเภทเมนู (เครื่องดื่มไม่ควรเจอ “ไม่ใส่ผัก”)
  const kind = item.custom && store ? kindOfStore(store.category) : menuKindOf(item.name, item.art, item.section);
  const shop = Boolean(store?.ownerId);
  // ของในร้านตัวเอง: สั่งเองไม่ได้ (ปุ่มสั่งซ่อน · แสดงทางไปจัดการร้านแทน)
  const mine = Boolean(store?.ownerId && me && store.ownerId === me.id);
  const unavailable = item.soldOut || (store ? !store.isOpen : false);
  const maxQty = Math.max(1, Math.min(20, item.stock ?? 20));
  // ร้านในศูนย์อาหารเดียวกันรวมตะกร้าได้ · คนละที่ = แยกออเดอร์ ไรเดอร์คนละคน → ป๊อปอัปแจ้งก่อน (D-114)

  const submit = async () => {
    setTried(true);
    if (needNote) {
      toast("เขียนเมนูที่อยากได้ก่อน", "error");
      return;
    }
    if (missing.length) {
      toast(`ยังไม่ได้เลือก${missing[0].name}`, "error");
      return;
    }
    await addToCart();
  };

  const addToCart = async (replace = false) => {
    // B-63: คนนอกใส่ตะกร้าได้แต่สั่งไม่ได้ (ตะกร้าเฉพาะคน มจธ.) → บอกตั้งแต่ตอนกด
    if (outsider) {
      toast("สั่งอาหารในมอได้เฉพาะคน มจธ. · บุคคลทั่วไปจ้างฟรีแลนซ์และทักแชทได้", "error");
      return;
    }
    const res = await add.mutate(storeId, { itemId: item.id, name: item.name, art: item.art, photo: item.photo, basePrice: item.price, options: allOptions, qty, note: note.trim() }, { replace });
    if (!res.ok) return;
    if (res.value.split) {
      setConfirmReplace(true);
      return;
    }
    if (roundId) await data.setCartRound(roundId);
    toast(res.value.replacedStore ? "เริ่มตะกร้าใหม่สำหรับร้านนี้แล้ว" : cartStore || (cart && cart.lines.length > 0) ? "ใส่ตะกร้าเดียวกันแล้ว (ร้านในที่เดียวกัน ค่าหิ้วครั้งเดียว)" : "ใส่ตะกร้าแล้ว", "success");
    router.push(`/food/${storeId}${roundId ? `?round=${roundId}` : ""}`);
  };

  return (
    <>
      <TopBar title={shop ? "รายละเอียดสินค้า" : item.name} subtitle={shop ? undefined : store?.name} backHref={`/food/${storeId}`} />
      <div className={cn("flex flex-col px-4 pb-action", shop ? "gap-5" : "gap-6")}>
        {shop ? (
          <div className="relative overflow-hidden rounded-[26px] bg-white shadow-soft">
            <div className="relative aspect-[4/3] bg-cream">
              {item.photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าของร้าน
                <img src={item.photo} alt={item.name} className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center">{item.custom ? <EmojiArt emoji="📝" className="size-32" /> : <FoodArt kind={item.art} className="size-36" />}</span>
              )}
              <FavoriteButton ownerId={store?.ownerId} itemId={item.id} name={item.name} className="absolute right-3 top-3 size-10" />
              {item.popular ? <span className="absolute left-3 top-3 rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white shadow-soft">ขายดี</span> : null}
            </div>
            <div className="flex flex-col gap-1 p-4">
              <h1 className="text-2xl font-bold leading-tight text-ink">{item.name}</h1>
              <p className="text-sm text-ink-muted">
                {store?.name}
                {item.section ? ` · ${item.section}` : ""}
              </p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-orange-600">{item.custom ? "ตามงบที่เลือก" : baht(item.price)}</span>
                {item.stock !== undefined && !item.soldOut ? <span className="text-sm font-medium text-ink-muted">เหลือ {item.stock} ชิ้น</span> : null}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full bg-cream-deep px-2.5 py-1 text-ink-soft">
                  <Package className="size-3.5" aria-hidden />
                  {store?.delivery === "pickup" ? "รับเองที่จุดนัด" : store?.delivery === "both" ? "รับเองหรือมีคนหิ้วส่ง" : "มีคนหิ้วส่ง"}
                </span>
                {store?.homemade ? <span className="rounded-full bg-sun-100 px-2.5 py-1 text-sun-800">ทำเอง</span> : null}
                {item.popular ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-red-700">
                    <Flame className="size-3.5" aria-hidden />
                    คนสั่งเยอะ
                  </span>
                ) : null}
              </div>
              {item.description ? (
                <div className="mt-2 text-sm leading-relaxed text-ink-soft">
                  <p className={more ? undefined : "line-clamp-2"}>{item.description}</p>
                  {item.description.length > 60 ? (
                    <button type="button" onClick={() => setMore(!more)} className="mt-0.5 font-semibold text-orange-700 underline-offset-2 hover:underline">
                      {more ? "ย่อลง" : "อ่านเพิ่มเติม"}
                    </button>
                  ) : null}
                </div>
              ) : null}
              {(item.allergens ?? store?.allergens) ? (
                <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
                  <span>
                    <b>สารก่อภูมิแพ้:</b> อาจมีส่วนผสมของ {item.allergens ?? store?.allergens}
                  </span>
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        <div hidden={shop} className={cn("relative grid h-44 place-items-center rounded-xl border border-line", TONE_SOFT_BG[store?.tone ?? "orange"])}>
          {item.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่าง
            <img src={item.photo} alt="" className="size-44 rounded-full object-cover shadow-soft ring-4 ring-white" />
          ) : item.custom ? (
            <EmojiArt emoji="📝" className="size-32" />
          ) : (
            <FoodArt kind={item.art} className="size-32" />
          )}
          <ExampleTag className="absolute left-3 top-3" />
          <FavoriteButton ownerId={store?.ownerId} itemId={item.id} name={item.name} className="absolute right-3 top-3" />
        </div>
        <div hidden={shop}>
          <p className="text-ink-soft">{item.description}</p>
          <p className="mt-1 font-display text-2xl font-bold">{item.custom ? "ตามงบที่เลือก" : baht(item.price)}</p>
          {/* ร้านกรอกไว้ตอนเปิดร้าน/ลงเมนู แต่เดิมไม่ขึ้นในหน้าสินค้า → คนแพ้อาหารต้องรู้ก่อนกดสั่ง */}
          {item.soldOut || item.stock !== undefined ? (
            <p className={cn("mt-1 text-sm font-semibold", item.soldOut ? "text-red-700" : "text-ink-soft")}>{item.soldOut ? "หมดแล้ว" : `เหลือ ${item.stock} ชิ้น`}</p>
          ) : null}
          {(item.allergens ?? store?.allergens) ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
              <span>
                <b>สารก่อภูมิแพ้:</b> อาจมีส่วนผสมของ {item.allergens ?? store?.allergens}
              </span>
            </p>
          ) : null}
        </div>
        {item.optionGroups.map((g) => {
          const Group = shop ? ChipGroup : OptionGroup;
          return <Group key={g.id} group={g} selected={selected[g.id] ?? []} onToggle={(oid) => toggle(g, oid)} error={tried && missing.some((m) => m.id === g.id)} />;
        })}
        {item.custom ? (
          <Field label="อยากได้เมนูอะไร" htmlFor="item-note" error={tried && needNote ? "เขียนชื่อเมนูที่อยากได้" : undefined}>
            <Textarea
              id="item-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder={kind === "drink" ? "เช่น ชาพีชหวานน้อย ไม่ใส่วิป" : kind === "noodle" ? "เช่น ก๋วยเตี๋ยวต้มยำหมู ไม่ใส่ผัก" : kind === "rice" ? "เช่น ข้าวผัดปลาสลิด ไม่ใส่ผัก" : "เช่น ขนมที่อยากได้ + รายละเอียด"}
            />
          </Field>
        ) : (
          <Field label="รายละเอียดเพิ่มเติม / สั่งพิเศษ" htmlFor="item-note" optional hint="บอกร้านได้เลย ร้านจะเห็นพร้อมออเดอร์">
            <div role="group" aria-label="ตัวเลือกสั่งพิเศษ" className="mb-2 flex flex-wrap gap-2">
              {quickNotesFor(item.name, kind, item.optionGroups).map((c) => {
                const paid = Boolean(c.price);
                const text = say(c.label);
                const on = paid ? extras.includes(c.label) : note.split(" · ").some((x) => x.trim() === text || x.trim() === c.label);
                return (
                  <Chip
                    key={c.label}
                    selected={on}
                    className="h-9 px-3.5"
                    onClick={() => {
                      if (paid) return setExtras((cur) => (cur.includes(c.label) ? cur.filter((x) => x !== c.label) : [...cur, c.label]));
                      setNote((cur) => {
                        const parts = cur
                          .split(" · ")
                          .map((x) => x.trim())
                          .filter(Boolean);
                        const has = (x: string) => x === text || x === c.label;
                        const next = parts.some(has) ? parts.filter((x) => !has(x)) : [...parts, text];
                        return next.join(" · ").slice(0, 120);
                      });
                    }}
                  >
                    {c.label}
                    {paid ? <span className="ml-1 font-semibold text-orange-700">{`+${baht(c.price ?? 0)}`}</span> : null}
                  </Chip>
                );
              })}
            </div>
            <Textarea id="item-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder={NOTE_PLACEHOLDER[kind]} />
          </Field>
        )}
      </div>
      {mine ? (
        <StickyAction className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-sm font-medium text-ink-soft">สินค้าของร้านคุณ · ลูกค้าเห็นปุ่มสั่งตรงนี้</p>
          <Button asChild variant="secondary" size="lg" className="shrink-0">
            <Link href="/shop/manage">จัดการร้าน</Link>
          </Button>
        </StickyAction>
      ) : (
        <StickyAction className="flex items-center gap-3">
          <QtyStepper value={Math.min(qty, maxQty)} onChange={setQty} max={maxQty} />
          <Button size="lg" className="flex-1" onClick={submit} loading={add.pending} disabled={unavailable}>
            {item.soldOut ? "เมนูนี้หมดแล้ว" : unavailable ? `ร้านปิดอยู่ · ${nextOpenLabel(store?.openHours) ?? `เปิด ${store?.openHours ?? ""}`}` : `ใส่ตะกร้า · ${baht(unit * Math.min(qty, maxQty))}`}
          </Button>
        </StickyAction>
      )}
      <ConfirmDialog
        open={confirmReplace}
        onOpenChange={setConfirmReplace}
        tone="primary"
        title="สั่งได้ทีละสถานที่"
        description={`“${store?.name ?? "ร้านนี้"}” อยู่คนละที่กับ ${cartStore?.name ? `“${cartStore.name}”` : "ของในตะกร้า"} สั่งได้ทีละสถานที่ · ไปสั่งตะกร้าเดิมให้เสร็จก่อน หรือเริ่มตะกร้าใหม่ (ของเดิมในตะกร้าจะถูกล้าง)`}
        confirmLabel="เริ่มตะกร้าใหม่"
        cancelLabel="เก็บตะกร้าเดิม"
        onConfirm={() => addToCart(true)}
      />
    </>
  );
}
