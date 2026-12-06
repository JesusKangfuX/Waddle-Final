"use client";

import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";
import { data, useMutation, useQuery, type CartLineOption, type MenuOptionGroup } from "@/lib/data";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { TONE_SOFT_BG } from "@/lib/services";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { PageSkeleton } from "@/components/ui/skeleton";
import { artForTitle, ItemArt } from "@/components/ui/item-art";
import { FoodArt } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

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
          {group.required ? "ต้องเลือก 1" : `เลือกได้สูงสุด ${group.max}`}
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
            <span className="text-sm text-ink-muted">{o.price ? `+${baht(o.price)}` : "ฟรี"}</span>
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

export function ItemScreen() {
  const router = useRouter();
  const search = useSearchParams();
  const roundId = search.get("round");
  const { storeId, itemId } = useParams<{ storeId: string; itemId: string }>();
  const { data: item, loading } = useQuery(`item:${itemId}`, () => data.getMenuItem(itemId));
  const { data: store } = useQuery(`store:${storeId}`, () => data.getStore(storeId));
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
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

  const toggle = (g: MenuOptionGroup, oid: string) =>
    setSelected((prev) => {
      const cur = prev[g.id] ?? [];
      if (g.max === 1) return { ...prev, [g.id]: [oid] };
      if (cur.includes(oid)) return { ...prev, [g.id]: cur.filter((x) => x !== oid) };
      if (cur.length >= g.max) return prev;
      return { ...prev, [g.id]: [...cur, oid] };
    });

  const submit = async () => {
    setTried(true);
    if (missing.length) {
      toast(`ยังไม่ได้เลือก${missing[0].name}`, "error");
      return;
    }
    const res = await add.mutate(storeId, { itemId: item.id, name: item.name, art: item.art, basePrice: item.price, options, qty, note: note.trim() });
    if (!res.ok) return;
    if (roundId) await data.setCartRound(roundId);
    toast(res.value.replacedStore ? "ล้างตะกร้าร้านเดิม แล้วใส่เมนูนี้แทน" : "ใส่ตะกร้าแล้ว", "success");
    router.push(`/food/${storeId}${roundId ? `?round=${roundId}` : ""}`);
  };

  return (
    <>
      <TopBar title={item.name} subtitle={store?.name} backHref={`/food/${storeId}`} />
      <div className="flex flex-col gap-6 px-4 pb-action">
        <div className={cn("relative grid h-44 place-items-center rounded-xl border border-line", TONE_SOFT_BG[store?.tone ?? "orange"])}>
          {artForTitle(item.name) ? <ItemArt kind={artForTitle(item.name)!} className="size-32" /> : <FoodArt kind={item.art} className="size-32" />}
          <ExampleTag className="absolute left-3 top-3" />
        </div>
        <div>
          <p className="text-ink-soft">{item.description}</p>
          <p className="mt-1 font-display text-2xl font-bold">{baht(item.price)}</p>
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
        <Field label="หมายเหตุถึงร้าน" htmlFor="item-note" optional>
          <Textarea id="item-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="เช่น ไม่ใส่ผัก แยกน้ำ" />
        </Field>
      </div>
      <StickyAction className="flex items-center gap-3">
        <QtyStepper value={qty} onChange={setQty} />
        <Button size="lg" className="flex-1" onClick={submit} loading={add.pending}>
          ใส่ตะกร้า · {baht(unit * qty)}
        </Button>
      </StickyAction>
    </>
  );
}
