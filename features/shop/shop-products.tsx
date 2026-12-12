"use client";

import { useMemo, useRef, useState } from "react";
import { ImagePlus, Minus, PackagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { data, useMutation, useQuery, type MenuItem, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/ui/thumb-art";
import { isDone, isNotReceived, LOW_STOCK, stockLevel } from "./shop-insights";

const isPaused = (p: MenuItem) => Boolean(p.soldOut) && p.stock !== 0;

type PFilter = "all" | "low" | "out" | "hidden";
type PSort = "best" | "stock" | "new";

const FILTERS: { key: PFilter; label: string }[] = [
  { key: "all", label: "ทั้งหมด" },
  { key: "low", label: "ใกล้หมด" },
  { key: "out", label: "หมด" },
  { key: "hidden", label: "พักขาย" },
];

/** แท็บ “สินค้า”: ค้นหา/กรอง/เรียง · สต็อก (+1 +10) · พักขาย · แก้ราคา · ยอดขายต่อสินค้า */
export function ShopProducts({ shopId, orders, homemade, defaultAllergens }: { shopId: string; orders: Task[]; homemade: boolean; defaultAllergens?: string }) {
  const { data: products } = useQuery(`menu:${shopId}`, () => data.listMenu(shopId));
  const updateProduct = useMutation(data.updateProduct);
  const remove = useMutation(data.removeProduct);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<PFilter>("all");
  const [sort, setSort] = useState<PSort>("best");

  const sales = useMemo(() => {
    const m = new Map<string, { qty: number; revenue: number; pending: number }>();
    for (const o of orders) {
      for (const l of o.items) {
        const s = m.get(l.name) ?? { qty: 0, revenue: 0, pending: 0 };
        if (isDone(o)) {
          s.qty += l.qty;
          s.revenue += l.qty * l.price;
        } else if (isNotReceived(o)) s.pending += l.qty;
        m.set(l.name, s);
      }
    }
    return m;
  }, [orders]);

  const list = (products ?? [])
    .filter((p) => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .filter((p) => (filter === "low" ? stockLevel(p) === "low" : filter === "out" ? stockLevel(p) === "out" : filter === "hidden" ? isPaused(p) : true))
    .sort((a, b) => {
      if (sort === "stock") return (a.stock ?? 9999) - (b.stock ?? 9999);
      if (sort === "new") return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
      return (sales.get(b.name)?.revenue ?? 0) - (sales.get(a.name)?.revenue ?? 0) || (b.soldCount ?? 0) - (a.soldCount ?? 0);
    });

  const all = products ?? [];
  const low = all.filter((p) => stockLevel(p) === "low").length;
  const out = all.filter((p) => stockLevel(p) === "out").length;
  const stockValue = all.reduce((n, p) => n + (p.stock ?? 0) * p.price, 0);
  const restock = (p: MenuItem, by: number) => updateProduct.mutate(p.id, { stock: Math.max(0, (p.stock ?? 0) + by) });

  return (
    <div className="flex flex-col gap-3.5">
      <dl className="grid grid-cols-4 gap-2 text-center">
        <Sum label="สินค้า" value={String(all.length)} />
        <Sum label="ใกล้หมด" value={String(low)} tone={low ? "text-orange-700" : undefined} />
        <Sum label="หมดแล้ว" value={String(out)} tone={out ? "text-red-700" : undefined} />
        <Sum label="มูลค่าสต็อก" value={baht(stockValue)} small />
      </dl>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input aria-label="ค้นหาสินค้า" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาสินค้า" className="pl-10" />
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          เพิ่มสินค้า
        </Button>
      </div>

      <div className="flex items-center gap-2">
        <div role="radiogroup" aria-label="กรองสินค้า" className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto">
          {FILTERS.map((f) => (
            <Chip key={f.key} role="radio" selected={filter === f.key} onClick={() => setFilter(f.key)} className="h-9 px-3.5">
              {f.label}
            </Chip>
          ))}
        </div>
        <select aria-label="เรียงสินค้า" value={sort} onChange={(e) => setSort(e.target.value as PSort)} className="h-9 shrink-0 rounded-full border border-line bg-white px-3 text-sm">
          <option value="best">ขายดี</option>
          <option value="stock">สต็อกน้อย</option>
          <option value="new">ใหม่สุด</option>
        </select>
      </div>

      {low + out > 0 ? (
        <p className="rounded-2xl bg-orange-50 p-3 text-sm text-ink-soft">
          <b className="text-ink">ควรเติมของ:</b>{" "}
          {all
            .filter((p) => ["low", "out"].includes(stockLevel(p)))
            .map((p) => p.name)
            .join(" · ")}
        </p>
      ) : null}

      {list.length ? (
        <ul className="flex flex-col gap-2.5">
          {list.map((p) => {
            const lv = stockLevel(p);
            const s = sales.get(p.name);
            return (
              <li key={p.id} className={cn("flex flex-col gap-2.5 rounded-2xl border border-ink/5 bg-white p-3", isPaused(p) && "opacity-70")}>
                <div className="flex items-center gap-3">
                  <Thumb art={p.art} photo={p.photo} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="text-sm text-ink-muted">
                      {baht(p.price)} · {`ขายแล้ว ${s?.qty ?? p.soldCount ?? 0} ชิ้น`}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {`รายรับ ${baht(s?.revenue ?? 0)}`}
                      {s?.pending ? ` · ${`รอส่ง/รอรับ ${s.pending}`}` : ""}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {isPaused(p) ? (
                        <Badge tone="neutral" size="sm">
                          พักขาย
                        </Badge>
                      ) : null}
                      {lv === "out" ? (
                        <Badge tone="red" size="sm">
                          หมด
                        </Badge>
                      ) : lv === "low" ? (
                        <Badge tone="orange" size="sm">
                          เหลือน้อย
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <Button size="icon-sm" variant="secondary" aria-label={`แก้ไข ${p.name}`} onClick={() => setEditing(p)}>
                    <Pencil aria-hidden />
                  </Button>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-cream px-2.5 py-2">
                  <span className="text-sm text-ink-soft">สต็อก</span>
                  <b className={cn("min-w-8 text-base", lv === "out" ? "text-red-700" : lv === "low" ? "text-orange-700" : "")}>{p.stock ?? "∞"}</b>
                  {p.stock !== undefined ? (
                    <div className="ml-auto flex items-center gap-1">
                      <Button size="icon-sm" variant="secondary" aria-label={`ลดจำนวน ${p.name}`} onClick={() => restock(p, -1)}>
                        <Minus aria-hidden />
                      </Button>
                      <Button size="icon-sm" variant="secondary" aria-label={`เพิ่มจำนวน ${p.name}`} onClick={() => restock(p, 1)}>
                        <Plus aria-hidden />
                      </Button>
                      <Button size="sm" variant="soft" aria-label={`+10 ${p.name}`} onClick={() => restock(p, 10)}>
                        <PackagePlus aria-hidden />
                        +10
                      </Button>
                    </div>
                  ) : (
                    <span className="ml-auto text-xs text-ink-muted">ไม่จำกัดจำนวน</span>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={`hide-${p.id}`} className="flex items-center gap-2 text-sm">
                    <Switch id={`hide-${p.id}`} checked={!isPaused(p)} onCheckedChange={(v) => updateProduct.mutate(p.id, { soldOut: !v })} />
                    <span className="font-medium">{isPaused(p) ? "พักขายอยู่" : "เปิดขาย"}</span>
                  </label>
                  <ConfirmButton
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`ลบ ${p.name}`}
                    title={`ลบ “${p.name}” ออกจากร้าน?`}
                    description="ลูกค้าจะไม่เห็นสินค้านี้อีก ออเดอร์ที่สั่งไปแล้วไม่กระทบ · ลบแล้วกู้คืนไม่ได้"
                    confirmLabel="ลบสินค้า"
                    cancelLabel="ไม่ลบ"
                    onConfirm={async () => {
                      await remove.mutate(p.id);
                    }}
                  >
                    <Trash2 className="text-red-700" aria-hidden />
                  </ConfirmButton>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">{all.length ? "ไม่พบสินค้าที่ตรงกับตัวกรอง" : "ยังไม่มีสินค้า กด “เพิ่มสินค้า” เพื่อเริ่มขาย"}</p>
      )}
      <p className="text-center text-xs text-ink-muted">{`แจ้งเตือน “เหลือน้อย” เมื่อสต็อก ≤ ${LOW_STOCK} ชิ้น`}</p>

      <AddProductSheet open={adding} onOpenChange={setAdding} defaultAllergens={defaultAllergens} homemade={homemade} />
      <EditProductSheet product={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function Sum({ label, value, tone, small }: { label: string; value: string; tone?: string; small?: boolean }) {
  return (
    <div className="rounded-xl bg-white px-1.5 py-2 shadow-soft">
      <dd className={cn("font-bold leading-tight", small ? "text-sm" : "text-xl", tone)}>{value}</dd>
      <dt className="text-[10.5px] leading-tight text-ink-muted">{label}</dt>
    </div>
  );
}

function EditProductSheet({ product, onClose }: { product: MenuItem | null; onClose: () => void }) {
  const update = useMutation(data.updateProduct);
  return (
    <Sheet open={Boolean(product)} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>{product ? <EditForm key={product.id} product={product} onDone={onClose} pending={update.pending} save={update.mutate} /> : null}</SheetContent>
    </Sheet>
  );
}

function EditForm({
  product,
  onDone,
  pending,
  save,
}: {
  product: MenuItem;
  onDone: () => void;
  pending: boolean;
  save: (id: string, patch: Partial<Pick<MenuItem, "price" | "stock" | "name" | "description">>) => Promise<{ ok: boolean }>;
}) {
  const [name, setName] = useState(product.name);
  const [desc, setDesc] = useState(product.description);
  const [price, setPrice] = useState(String(product.price));
  const [stock, setStock] = useState(product.stock === undefined ? "" : String(product.stock));
  return (
    <div className="flex flex-col gap-4 pb-2">
      <div>
        <SheetTitle>แก้ไขสินค้า</SheetTitle>
        <SheetDescription>เปลี่ยนชื่อ ราคา หรือจำนวนคงเหลือ</SheetDescription>
      </div>
      <Field label="ชื่อสินค้า" htmlFor="e-name">
        <Input id="e-name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="รายละเอียด" htmlFor="e-desc" optional>
        <Input id="e-desc" value={desc} maxLength={80} onChange={(e) => setDesc(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="ราคา (฿)" htmlFor="e-price">
          <Input id="e-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="จำนวนคงเหลือ" htmlFor="e-stock">
          <Input id="e-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} />
        </Field>
      </div>
      <Button
        size="lg"
        loading={pending}
        onClick={async () => {
          const res = await save(product.id, { name, description: desc, price: Number(price), ...(stock === "" ? {} : { stock: Number(stock) }) });
          if (!res.ok) return;
          toast("บันทึกสินค้าแล้ว", "success");
          onDone();
        }}
      >
        บันทึก
      </Button>
    </div>
  );
}

export function AddProductSheet({ open, onOpenChange, defaultAllergens, homemade }: { open: boolean; onOpenChange: (v: boolean) => void; defaultAllergens?: string; homemade: boolean }) {
  const add = useMutation(data.addProduct);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [allergens, setAllergens] = useState(defaultAllergens ?? "");
  const [section, setSection] = useState("");
  const [photo, setPhoto] = useState("");
  const [optName, setOptName] = useState("");
  const [optList, setOptList] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // ย่อรูปก่อนเก็บ (ด้านยาวสุด 480px) ไม่ให้พื้นที่เก็บข้อมูลเดโมเต็ม
  const pick = (file?: File) => {
    if (!file) return;
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 480 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      setPhoto(c.toDataURL("image/jpeg", 0.75));
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const submit = async () => {
    const res = await add.mutate({
      name,
      description: desc,
      price: Number(price),
      stock: Number(stock),
      allergens,
      section,
      photo: photo || undefined,
      optionGroupName: optName,
      optionNames: optList.split(/[,，\n]/),
    });
    if (!res.ok) return;
    toast(`เพิ่ม “${name.trim()}” แล้ว`, "success");
    setName("");
    setDesc("");
    setPrice("");
    setSection("");
    setPhoto("");
    setOptName("");
    setOptList("");
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="flex flex-col gap-4 pb-2">
          <div>
            <SheetTitle>เพิ่มสินค้า</SheetTitle>
            <SheetDescription>ทุกสินค้าผ่านการตรวจอัตโนมัติก่อนขึ้นหน้าร้าน</SheetDescription>
          </div>
          <div className="flex items-center gap-3">
            <input ref={fileRef} id="p-photo" type="file" accept="image/*" className="sr-only" aria-label="รูปสินค้า" onChange={(e) => pick(e.target.files?.[0])} />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="press grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-line-strong bg-cream text-ink-muted"
            >
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt="" className="size-full object-cover" />
              ) : (
                <ImagePlus className="size-6" aria-hidden />
              )}
            </button>
            <p className="text-sm text-ink-muted">{photo ? "แตะรูปเพื่อเปลี่ยน" : "เพิ่มรูปสินค้า (ไม่บังคับ) · ร้านที่มีรูปขายดีกว่า"}</p>
          </div>
          <Field label="ชื่อสินค้า" htmlFor="p-name">
            <Input id="p-name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="เช่น คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)" />
          </Field>
          <Field label="รายละเอียด" htmlFor="p-desc" optional>
            <Input id="p-desc" value={desc} maxLength={80} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <Field label="หมวดสินค้า" htmlFor="p-section" optional hint="เช่น ขนม เครื่องดื่ม ของใช้ — สินค้าหมวดเดียวกันจะจัดกลุ่มในหน้าร้าน">
            <Input id="p-section" value={section} maxLength={20} onChange={(e) => setSection(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ราคา (฿)" htmlFor="p-price">
              <Input id="p-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="จำนวน" htmlFor="p-stock">
              <Input id="p-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} />
            </Field>
          </div>
          <Field label="ตัวเลือกให้ลูกค้าเลือก" htmlFor="p-opts" optional hint="เช่น ขนาด: S, M, L หรือ รส: ช็อก, วานิลลา — คั่นด้วยเครื่องหมายจุลภาค (อย่างน้อย 2 ตัวเลือก)">
            <div className="flex flex-col gap-2">
              <Input id="p-opt-name" aria-label="ชื่อกลุ่มตัวเลือก" value={optName} maxLength={20} onChange={(e) => setOptName(e.target.value)} placeholder="ชื่อกลุ่ม เช่น ขนาด หรือ รส" />
              <Input id="p-opts" value={optList} onChange={(e) => setOptList(e.target.value)} placeholder="S, M, L" />
            </div>
          </Field>
          {homemade ? (
            <Field label="ส่วนผสมที่อาจแพ้" htmlFor="p-all">
              <Input id="p-all" value={allergens} onChange={(e) => setAllergens(e.target.value)} />
            </Field>
          ) : null}
          <Button size="lg" onClick={submit} loading={add.pending}>
            เพิ่มสินค้า
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
