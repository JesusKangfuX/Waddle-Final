"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Minus, Plus, Store as StoreIcon, Trash2 } from "lucide-react";
import { data, useMutation, useQuery, type StoreCategory } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { TASK_STATUS_META } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Field, Input, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { RuleAck } from "@/components/ui/rule-ack";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-tracker";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";

const SHOP_CATEGORIES: { key: StoreCategory; label: string }[] = [
  { key: "dessert", label: "ขนม / เบเกอรี่" },
  { key: "snack", label: "ของว่าง" },
  { key: "drink", label: "เครื่องดื่ม" },
  { key: "rice", label: "อาหาร" },
  { key: "healthy", label: "สุขภาพ" },
  { key: "noodle", label: "เส้น" },
];

/** S1 เปิดร้าน (เฉพาะคน มจธ. ที่ยืนยันแล้ว — กันด้วย RouteGate) */
export function ShopNewScreen() {
  const router = useRouter();
  const { data: shop, loading } = useQuery("my-shop", () => data.getMyShop());
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [category, setCategory] = useState<StoreCategory>("dessert");
  const [delivery, setDelivery] = useState<"pickup" | "runner">("pickup");
  const [pointId, setPointId] = useState("pp-library");
  const [homemade, setHomemade] = useState(true);
  const [allergens, setAllergens] = useState("");
  const [preorder, setPreorder] = useState(true);
  const [hours, setHours] = useState("สั่งล่วงหน้าได้ถึง 20:00 น.");
  const [ack, setAck] = useState(false);
  const [ackError, setAckError] = useState<string>();
  const create = useMutation(data.createShop);

  useEffect(() => {
    if (shop) router.replace("/shop/manage");
  }, [shop, router]);
  if (loading && shop === undefined) return <PageSkeleton />;

  const submit = async () => {
    if (!ack) {
      setAckError("ติ๊กยืนยันกฎก่อนเปิดร้าน");
      return;
    }
    setAckError(undefined);
    const res = await create.mutate({ name, tagline, category, delivery, pickupPointId: pointId, homemade, preorder, openHours: hours, allergens });
    if (!res.ok) return;
    toast("เปิดร้านแล้ว เพิ่มสินค้าชิ้นแรกได้เลย", "success");
    router.replace("/shop/manage");
  };

  return (
    <>
      <TopBar title="เปิดร้าน" subtitle="ขายของให้คนในมอ ไม่มีค่าธรรมเนียม (DEMO)" backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-action pt-1">
        <div className="flex items-center gap-3 rounded-2xl bg-grass-100 p-3">
          <Goose state="market" size={64} decorative />
          <p className="text-sm text-ink-soft">
            <b className="block text-ink">ขายคุกกี้ ขนม หรือของทำเอง</b>
            ลูกค้าสั่งและจ่ายผ่านแอป เงินพักกลางจนส่งของด้วยรหัส 4 หลัก
          </p>
        </div>
        <Field label="ชื่อร้าน" htmlFor="shop-name">
          <Input id="shop-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="เช่น คุกกี้บ้านฟ้า" />
        </Field>
        <Field label="คำอธิบายสั้น ๆ" htmlFor="shop-tag" optional>
          <Input id="shop-tag" value={tagline} maxLength={60} onChange={(e) => setTagline(e.target.value)} placeholder="เช่น คุกกี้โฮมเมด อบสดทุกเช้า" />
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">ขายอะไร</legend>
          <div className="flex flex-wrap gap-2">
            {SHOP_CATEGORIES.map((c) => (
              <Chip key={c.key} role="radio" selected={category === c.key} onClick={() => setCategory(c.key)}>
                {c.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">ลูกค้ารับของยังไง</legend>
          <RadioGroup value={delivery} onValueChange={(v) => setDelivery(v as "pickup" | "runner")}>
            <RadioRow id="dl-pickup" value="pickup" title="รับเองที่จุดนัดรับ" description="ไม่มีค่าส่ง · นัดรับด้วยรหัส 4 หลัก" />
            <RadioRow id="dl-runner" value="runner" title="ให้มดส่ง" description="ลูกค้าจ่ายค่าหิ้ว · มดมารับของที่ร้าน" />
          </RadioGroup>
        </fieldset>
        <PickupPointPicker id="shop-point" value={pointId} onChange={setPointId} label="จุดนัดรับของร้าน" />
        <label htmlFor="sw-home" className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <span>
            <span className="block font-semibold">ของกินทำเอง (Homemade)</span>
            <span className="text-sm text-ink-muted">ต้องแจ้งส่วนผสมที่อาจแพ้</span>
          </span>
          <Switch id="sw-home" checked={homemade} onCheckedChange={setHomemade} />
        </label>
        {homemade ? (
          <Field label="ส่วนผสมที่อาจแพ้" htmlFor="allergens" hint="เช่น แป้งสาลี นม ไข่ ถั่ว">
            <Textarea id="allergens" className="min-h-16" value={allergens} onChange={(e) => setAllergens(e.target.value)} />
          </Field>
        ) : null}
        <label htmlFor="sw-pre" className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white px-4 py-3">
          <span>
            <span className="block font-semibold">รับพรีออเดอร์</span>
            <span className="text-sm text-ink-muted">ลูกค้าสั่งล่วงหน้าได้</span>
          </span>
          <Switch id="sw-pre" checked={preorder} onCheckedChange={setPreorder} />
        </label>
        <Field label="เวลาเปิด / รับออเดอร์" htmlFor="hours">
          <Input id="hours" value={hours} onChange={(e) => setHours(e.target.value)} />
        </Field>
        <RuleAck id="shop-ack" checked={ack} onChange={setAck} error={ackError}>
          ยืนยันว่าไม่ขายสินค้าต้องห้าม (แอลกอฮอล์ บุหรี่ ยา ฯลฯ) และเป็นไปตามกฎการขายของในมหาวิทยาลัย
        </RuleAck>
      </div>
      <StickyAction>
        <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
          <StoreIcon aria-hidden />
          เปิดร้าน
        </Button>
      </StickyAction>
    </>
  );
}

/** S2 ร้านของฉัน: เปิด/ปิดร้าน · สินค้าและสต็อก · ออเดอร์ */
export function ShopManageScreen() {
  const { data: shop, loading } = useQuery("my-shop", () => data.getMyShop());
  const shopId = shop?.id;
  const { data: products } = useQuery(shopId ? `menu:${shopId}` : null, () => data.listMenu(shopId ?? ""));
  const { data: orders } = useQuery("shop-orders", () => data.listShopOrders());
  const { data: users } = useQuery("users", () => data.listUsers());
  const update = useMutation(data.updateShop);
  const updateProduct = useMutation(data.updateProduct);
  const remove = useMutation(data.removeProduct);
  const simulate = useMutation(data.simulateShopOrder);
  const [adding, setAdding] = useState(false);

  if (loading && shop === undefined) return <PageSkeleton />;
  if (!shop)
    return (
      <>
        <TopBar title="ร้านของฉัน" backHref="/profile" />
        <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
          <Goose state="market" size={130} decorative />
          <p className="text-lg font-semibold">ยังไม่มีร้าน</p>
          <p className="max-w-[30ch] text-sm text-ink-muted">เปิดร้านขายคุกกี้ ขนม หรือของทำเองให้คนในมอ</p>
          <Button asChild className="mt-3">
            <Link href="/shop/new">เปิดร้าน</Link>
          </Button>
        </div>
      </>
    );

  const active = (orders ?? []).filter((o) => ["awaiting_payment", "paid", "in_progress", "delivered"].includes(o.status));
  const sales = (orders ?? []).filter((o) => o.status !== "cancelled").reduce((s, o) => s + o.total, 0);

  return (
    <>
      <TopBar title="ร้านของฉัน" subtitle={shop.name} backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-10 pt-1">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            <Thumb art={shop.category} title={shop.name} tone={shop.tone} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold">{shop.name}</p>
              <p className="truncate text-sm text-ink-muted">{shop.location}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {shop.homemade ? <Badge tone="sun" size="sm">ทำเอง</Badge> : null}
                {shop.preorder ? <Badge tone="sky" size="sm">รับพรีออเดอร์</Badge> : null}
                <Badge tone={shop.delivery === "pickup" ? "grass" : "orange"} size="sm">
                  {shop.delivery === "pickup" ? "ลูกค้ารับเอง" : "มดส่ง"}
                </Badge>
              </div>
            </div>
          </div>
          <label htmlFor="shop-open" className="flex items-center justify-between rounded-xl bg-cream px-3 py-2.5">
            <span className="font-medium">{shop.isOpen ? "ร้านเปิดอยู่ รับออเดอร์" : "ร้านปิดชั่วคราว"}</span>
            <Switch id="shop-open" checked={shop.isOpen} onCheckedChange={(v) => update.mutate({ isOpen: v })} />
          </label>
          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat label="รอส่ง" value={String(active.length)} />
            <Stat label="ยอดขาย" value={baht(sales)} />
            <Stat label="สินค้า" value={String(products?.length ?? 0)} />
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/food/${shop.id}`}>ดูหน้าร้านแบบที่ลูกค้าเห็น</Link>
          </Button>
        </Card>

        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">สินค้า</h2>
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              เพิ่มสินค้า
            </Button>
          </div>
          {products && products.length ? (
            <ul className="flex flex-col gap-2">
              {products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                  <Thumb art={p.art} tone={shop.tone} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{p.name}</p>
                    <p className="text-sm text-ink-muted">
                      {baht(p.price)} · {p.stock === 0 ? <span className="font-semibold text-red-700">หมด</span> : `เหลือ ${p.stock ?? "ไม่จำกัด"}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon-sm" variant="secondary" aria-label={`ลดจำนวน ${p.name}`} onClick={() => updateProduct.mutate(p.id, { stock: Math.max(0, (p.stock ?? 0) - 1) })}>
                      <Minus aria-hidden />
                    </Button>
                    <Button size="icon-sm" variant="secondary" aria-label={`เพิ่มจำนวน ${p.name}`} onClick={() => updateProduct.mutate(p.id, { stock: (p.stock ?? 0) + 1 })}>
                      <Plus aria-hidden />
                    </Button>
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
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีสินค้า กด “เพิ่มสินค้า” เพื่อเริ่มขาย</p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-base font-semibold">ออเดอร์</h2>
          {orders && orders.length ? (
            <ul className="flex flex-col gap-2">
              {orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/ant/jobs/${o.id}`} className="press flex items-center gap-3 rounded-2xl border border-line bg-white p-3 outline-none">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{users?.find((u) => u.id === o.requesterId)?.name ?? "ลูกค้า"} · {baht(o.total)}</p>
                      <p className="truncate text-sm text-ink-muted">
                        {o.items.map((i) => `${i.name} ×${i.qty}`).join(", ")} · {timeAgo(o.createdAt)}
                      </p>
                      <p className="text-xs text-ink-muted">{TASK_STATUS_META[o.status].description}</p>
                    </div>
                    <StatusBadge status={o.status} />
                    <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-sm text-ink-muted">ยังไม่มีออเดอร์</p>
          )}
          <Button
            variant="soft"
            loading={simulate.pending}
            onClick={async () => {
              const res = await simulate.mutate();
              if (res.ok) toast("มีออเดอร์ใหม่เข้าร้าน", "success");
            }}
          >
            DEMO: จำลองออเดอร์ใหม่
          </Button>
          <DemoBanner />
        </section>
      </div>

      <AddProductSheet open={adding} onOpenChange={setAdding} defaultAllergens={shop.allergens} homemade={Boolean(shop.homemade)} />
    </>
  );

}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-cream px-2 py-2">
      <p className="text-lg font-bold leading-tight">{value}</p>
      <p className="text-xs text-ink-muted">{label}</p>
    </div>
  );
}

function AddProductSheet({ open, onOpenChange, defaultAllergens, homemade }: { open: boolean; onOpenChange: (v: boolean) => void; defaultAllergens?: string; homemade: boolean }) {
  const add = useMutation(data.addProduct);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("10");
  const [allergens, setAllergens] = useState(defaultAllergens ?? "");

  const submit = async () => {
    const res = await add.mutate({ name, description: desc, price: Number(price), stock: Number(stock), allergens });
    if (!res.ok) return;
    toast("เพิ่มสินค้าแล้ว", "success");
    setName("");
    setDesc("");
    setPrice("");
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
          <Field label="ชื่อสินค้า" htmlFor="p-name">
            <Input id="p-name" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} placeholder="เช่น คุกกี้ช็อกชิป (กล่อง 6 ชิ้น)" />
          </Field>
          <Field label="รายละเอียด" htmlFor="p-desc" optional>
            <Input id="p-desc" value={desc} maxLength={80} onChange={(e) => setDesc(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ราคา (฿)" htmlFor="p-price">
              <Input id="p-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="จำนวน" htmlFor="p-stock">
              <Input id="p-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ""))} />
            </Field>
          </div>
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
