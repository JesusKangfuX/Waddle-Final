"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { data, useMutation, useQuery, type CartLineOption, type MenuOptionGroup } from "@/lib/data";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { TONE_SOFT_BG } from "@/lib/services";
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
import { storeGroup } from "@/lib/store-group";

function OptionGroup({
  group,
  selected,
  onToggle,
  error,
}: {
  group: MenuOptionGroup;
  selected: string[];
  onToggle: (optionId: string) => void;
  error?: boolean;
}) {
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
            className={cn(
              "flex min-h-13 items-center gap-3 rounded-lg border px-4 py-2 text-left",
              on ? "border-orange-500 bg-orange-50" : "border-line bg-white",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid size-6 shrink-0 place-items-center border border-line",
                single ? "rounded-full" : "rounded-[8px]",
                on ? "bg-orange-500" : "bg-white",
              )}
            >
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

/**
 * ปุ่มลัดสั่งพิเศษ — กดแล้วเติมลงในช่องรายละเอียด (กดซ้ำ = เอาออก) · ชุดปุ่มตามประเภทเมนู
 * ไม่มีปุ่มที่ร้านต้องคิดเงินเพิ่ม (เช่น เพิ่มไข่) — ของที่มีราคาเพิ่มต้องเป็นตัวเลือกของเมนู ราคาจะได้ถูก
 */
const SPECIAL_REQUESTS = {
  food: ["ไม่ใส่ผัก", "เผ็ดน้อย", "ไม่เผ็ด", "แยกน้ำ", "ไม่ใส่ต้นหอม", "ขอช้อนส้อม"],
  drink: ["หวานน้อย", "ไม่หวาน", "น้ำแข็งน้อย", "ไม่ใส่น้ำแข็ง", "แยกน้ำแข็ง"],
  snack: ["แยกถุง", "ไม่ต้องใส่ช้อน"],
} as const;
type RequestKind = keyof typeof SPECIAL_REQUESTS;

// ชื่อเมนูที่เป็นเครื่องดื่มแน่ ๆ (กันเมนูอาหารที่ข้อมูลภาพวาดผิดเป็น drink เช่น ก๋วยเตี๋ยวน้ำตก)
const DRINK_WORD = /ชา(?!บู)|กาแฟ|โกโก้|นม(?!ปัง)|ปั่น|โซดา|น้ำ(?!ตก|พริก|ซุป|ใส|ข้น|แกง|ปลา|มัน|จิ้ม|ราด)|ลาเต้|มัทฉะ|เอสเปรสโซ|อเมริกาโน|คาปูชิโน|มอคค่า|แฟรปป|สมูท|latte|tea|coffee|frapp|soda|juice/i;

/** เมนูนี้เป็นเครื่องดื่ม/ของว่าง/อาหาร — ใช้เลือกชุดปุ่มสั่งพิเศษ */
function requestKind(item: { name: string; art: string }, storeCategory?: string): RequestKind {
  if (item.art === "drink" && (storeCategory === "drink" || DRINK_WORD.test(item.name))) return "drink";
  if (item.art === "dessert" || item.art === "snack") return "snack";
  return "food";
}

export function ItemScreen() {
  const router = useRouter();
  const search = useSearchParams();
  const roundId = search.get("round");
  const { storeId, itemId } = useParams<{ storeId: string; itemId: string }>();
  const { data: item, loading } = useQuery(`item:${itemId}`, () => data.getMenuItem(itemId));
  const { data: store } = useQuery(`store:${storeId}`, () => data.getStore(storeId));
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: cartStore } = useQuery(cart?.storeId && cart.storeId !== storeId ? `store:${cart.storeId}` : null, () => data.getStore(cart?.storeId ?? ""));
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const add = useMutation(data.addToCart);

  if (loading && !item) return <PageSkeleton />;
  if (!item || item.storeId !== storeId) return <EmptyState goose="error" title="ไม่พบเมนูนี้" />;

  const options: CartLineOption[] = item.optionGroups.flatMap((g) =>
    (selected[g.id] ?? []).map((oid) => {
      const o = g.options.find((x) => x.id === oid)!;
      return { groupId: g.id, optionId: o.id, name: o.name, price: o.price };
    }),
  );
  const unit = item.price + options.reduce((s, o) => s + o.price, 0);
  const missing = item.optionGroups.filter((g) => g.required && !(selected[g.id]?.length));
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

  const unavailable = item.soldOut || (store ? !store.isOpen : false);
  const maxQty = Math.max(1, Math.min(20, item.stock ?? 20));
  // ร้านในศูนย์อาหารเดียวกันรวมตะกร้าได้ · คนละที่ = แยกออเดอร์ ไรเดอร์คนละคน → ป๊อปอัปแจ้งก่อน (D-114)
  const otherStoreInCart = Boolean(cart && cart.storeId && cart.storeId !== storeId && cart.lines.length > 0 && cartStore && store && storeGroup(cartStore) !== storeGroup(store));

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
    if (otherStoreInCart && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    await addToCart();
  };

  const addToCart = async (replace = false) => {
    const res = await add.mutate(storeId, { itemId: item.id, name: item.name, art: item.art, photo: item.photo, basePrice: item.price, options, qty, note: note.trim() }, { replace });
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
      <TopBar title={item.name} subtitle={store?.name} backHref={`/food/${storeId}`} />
      <div className="flex flex-col gap-6 px-4 pb-action">
        <div className={cn("relative grid h-44 place-items-center rounded-xl border border-line", TONE_SOFT_BG[store?.tone ?? "orange"])}>
          {item.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่าง
            <img src={item.photo} alt="" className="size-44 rounded-full object-cover shadow-soft ring-4 ring-white" />
          ) : (
            item.custom ? <EmojiArt emoji="📝" className="size-32" /> : <FoodArt kind={item.art} className="size-32" />
          )}
          <ExampleTag className="absolute left-3 top-3" />
          <FavoriteButton itemId={item.id} name={item.name} className="absolute right-3 top-3" />
        </div>
        <div>
          <p className="text-ink-soft">{item.description}</p>
          <p className="mt-1 font-display text-2xl font-bold">{item.custom ? "ตามงบที่เลือก" : baht(item.price)}</p>
          {/* ร้านกรอกไว้ตอนเปิดร้าน/ลงเมนู แต่เดิมไม่ขึ้นในหน้าสินค้า → คนแพ้อาหารต้องรู้ก่อนกดสั่ง */}
          {item.soldOut || item.stock !== undefined ? (
            <p className={cn("mt-1 text-sm font-semibold", item.soldOut ? "text-red-700" : "text-ink-soft")}>
              {item.soldOut ? "หมดแล้ว" : `เหลือ ${item.stock} ชิ้น`}
            </p>
          ) : null}
          {item.allergens ?? store?.allergens ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-sun-100 px-3 py-2 text-sm text-ink">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
              <span>
                <b>สารก่อภูมิแพ้:</b> อาจมีส่วนผสมของ {item.allergens ?? store?.allergens}
              </span>
            </p>
          ) : null}
        </div>
        {item.optionGroups.map((g) => (
          <OptionGroup
            key={g.id}
            group={g}
            selected={selected[g.id] ?? []}
            onToggle={(oid) => toggle(g, oid)}
            error={tried && missing.some((m) => m.id === g.id)}
          />
        ))}
        {item.custom ? (
          <Field label="อยากได้เมนูอะไร" htmlFor="item-note" error={tried && needNote ? "เขียนชื่อเมนูที่อยากได้" : undefined}>
            <Textarea id="item-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="เช่น ข้าวผัดปลาสลิด ไม่ใส่ผัก / ชาพีชหวานน้อย" />
          </Field>
        ) : (
          <Field label="รายละเอียดเพิ่มเติม / สั่งพิเศษ" htmlFor="item-note" optional hint="บอกร้านได้เลย ร้านจะเห็นพร้อมออเดอร์">
            <div role="group" aria-label="ตัวเลือกสั่งพิเศษ" className="no-scrollbar -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
              {SPECIAL_REQUESTS[requestKind(item, store?.category)].map((r) => {
                const on = note.split(" · ").includes(r);
                return (
                  <Chip key={r} selected={on} className="h-9 px-3.5" onClick={() => setNote((cur) => {
                    const parts = cur.split(" · ").map((x) => x.trim()).filter(Boolean);
                    const next = parts.includes(r) ? parts.filter((x) => x !== r) : [...parts, r];
                    return next.join(" · ").slice(0, 120);
                  })}>
                    {r}
                  </Chip>
                );
              })}
            </div>
            <Textarea
              id="item-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={120}
              placeholder={{ food: "เช่น ไม่ใส่ผัก แยกน้ำ", drink: "เช่น หวานน้อย น้ำแข็งน้อย", snack: "เช่น แยกถุงให้ 2 ถุง" }[requestKind(item, store?.category)]}
            />
            <p className="mt-1.5 text-xs text-ink-muted">ของที่ร้านคิดเงินเพิ่ม (เช่น เพิ่มไข่ดาว) เลือกได้จากตัวเลือกด้านบนเท่านั้น · ราคาจะได้ตรงกับที่จ่าย</p>
          </Field>
        )}
      </div>
      <StickyAction className="flex items-center gap-3">
        <QtyStepper value={Math.min(qty, maxQty)} onChange={setQty} max={maxQty} />
        <Button size="lg" className="flex-1" onClick={submit} loading={add.pending} disabled={unavailable}>
          {item.soldOut ? "เมนูนี้หมดแล้ว" : unavailable ? `ร้านปิดอยู่ · เปิด ${store?.openHours ?? ""}` : `ใส่ตะกร้า · ${baht(unit * Math.min(qty, maxQty))}`}
        </Button>
      </StickyAction>
      <ConfirmDialog
        open={confirmReplace}
        onOpenChange={setConfirmReplace}
        tone="primary"
        title="ร้านนี้อยู่คนละที่กับของในตะกร้า"
        description={`“${store?.name ?? "ร้านนี้"}” อยู่คนละโรงอาหารกับ${cartStore?.name ? ` “${cartStore.name}”` : "ร้านเดิม"} ต้องแยกเป็นอีกออเดอร์ และอาจต้องจ่ายค่าหิ้วให้ไรเดอร์อีกคน (ร้านในโรงอาหารเดียวกันรวมตะกร้าได้ ไม่เสียเพิ่ม) · ไปจ่ายตะกร้าเดิมก่อน แล้วค่อยกลับมาสั่งร้านนี้ หรือเริ่มตะกร้าใหม่ (ของเดิมถูกล้าง)`}
        confirmLabel="เริ่มตะกร้าใหม่"
        cancelLabel="เก็บตะกร้าเดิม"
        onConfirm={() => addToCart(true)}
      />
    </>
  );
}
