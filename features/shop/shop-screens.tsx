"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Store as StoreIcon } from "lucide-react";
import { data, useMutation, useQuery, type StoreCategory } from "@/lib/data";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { StarGlyph } from "@/components/ui/task-art";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Field, Input, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { RuleAck } from "@/components/ui/rule-ack";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { ResetDemoButton } from "@/components/ui/reset-demo";
import { ShopOrders, type OrderFilter } from "./shop-orders";
import { ShopOverview } from "./shop-overview";
import { ShopSettingsCard, SHOP_DELIVERY_OPTIONS, type ShopDelivery } from "./shop-settings";
import { ShopProducts } from "./shop-products";
import { isOpenOrder } from "./shop-insights";
import { openHoursProblem, withinHours } from "@/lib/store-hours";

const SHOP_CATEGORIES: { key: StoreCategory; label: string }[] = [
  { key: "dessert", label: "ของหวาน" },
  { key: "snack", label: "ของว่าง" },
  { key: "drink", label: "เครื่องดื่ม" },
  { key: "rice", label: "ข้าว" },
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
  const [delivery, setDelivery] = useState<ShopDelivery>("pickup");
  const [pointId, setPointId] = useState("pp-library");
  const [homemade, setHomemade] = useState(true);
  const [allergens, setAllergens] = useState("");
  const [hours, setHours] = useState("09:00–20:00 น.");
  const [ack, setAck] = useState(false);
  const [ackError, setAckError] = useState<string>();
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createShop);

  useEffect(() => {
    if (shop) router.replace("/shop/manage");
  }, [shop, router]);
  if (loading && shop === undefined) return <PageSkeleton />;

  const allergensMissing = homemade && !allergens.trim();
  const hoursError = openHoursProblem(hours); // R-02: เวลาที่ระบบอ่านไม่ออก = ร้านเปิด/ปิดไม่ตรงที่ตั้งใจ
  const submit = async () => {
    setTried(true);
    if (hoursError) {
      document.getElementById("hours")?.scrollIntoView({ block: "center", behavior: "smooth" });
      document.getElementById("hours")?.focus();
      return;
    }
    if (allergensMissing) {
      document.getElementById("allergens")?.scrollIntoView({ block: "center", behavior: "smooth" });
      document.getElementById("allergens")?.focus();
      return;
    }
    if (!ack) {
      setAckError("ติ๊กยืนยันกฎก่อนเปิดร้าน");
      return;
    }
    setAckError(undefined);
    const res = await create.mutate({ name, tagline, category, delivery, pickupPointId: pointId, homemade, preorder: false, openHours: hours, allergens });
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
            ลูกค้าจ่ายผ่านแอป ระบบถือเงินไว้จนลูกค้ากด “ได้รับของแล้ว”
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
          {/* ร้านในแอปคือร้านอาหาร/ขนม (ผูกกับระบบสั่งอาหาร) · ของอย่างอื่นมีที่ลงขายอยู่แล้ว → บอกทางแทนให้งง */}
          <p className="mb-2 text-sm text-ink-muted">
            ร้านในแอปเป็นร้านอาหาร เครื่องดื่ม และขนม · ขายเสื้อผ้า หนังสือ ของมือสอง หรืองานฝีมือ{" "}
            <Link href="/market/new" className="font-semibold text-orange-700 hover:underline">
              ลงในตลาด
            </Link>
          </p>
          <div role="radiogroup" aria-label="ขายอะไร" className="flex flex-wrap gap-2">
            {SHOP_CATEGORIES.map((c) => (
              <Chip key={c.key} role="radio" selected={category === c.key} onClick={() => setCategory(c.key)}>
                {c.label}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1.5 text-sm font-semibold">ลูกค้ารับของยังไง</legend>
          <RadioGroup value={delivery} onValueChange={(v) => setDelivery(v as ShopDelivery)}>
            {SHOP_DELIVERY_OPTIONS.map((o) => (
              <RadioRow key={o.value} id={`dl-${o.value}`} value={o.value} title={o.title} description={o.description} />
            ))}
          </RadioGroup>
        </fieldset>
        <PickupPointPicker id="shop-point" value={pointId} onChange={setPointId} label="จุดนัดพบของร้าน (ที่ลูกค้ารับของ)" />
        <label htmlFor="sw-home" className="flex items-center justify-between gap-3 rounded-2xl border border-ink/5 bg-white px-4 py-3">
          <span>
            <span className="block font-semibold">ของกินทำเอง (Homemade)</span>
            <span className="text-sm text-ink-muted">ต้องแจ้งส่วนผสมที่อาจแพ้</span>
          </span>
          <Switch id="sw-home" checked={homemade} onCheckedChange={setHomemade} />
        </label>
        {homemade ? (
          <Field label="ส่วนผสมที่อาจแพ้" htmlFor="allergens" hint="เช่น แป้งสาลี นม ไข่ ถั่ว" error={tried && allergensMissing ? "กรอกส่วนผสมที่อาจแพ้ (ถ้าไม่มี ให้ปิดสวิตช์ของกินทำเอง)" : undefined}>
            <Textarea id="allergens" className="min-h-16" aria-invalid={(tried && allergensMissing) || undefined} value={allergens} onChange={(e) => setAllergens(e.target.value)} />
          </Field>
        ) : null}
        <Field label="เวลาเปิด / รับออเดอร์" htmlFor="hours" hint="เช่น 09:00–20:00 น. · ปิดหลังเที่ยงคืนได้ เช่น 18:00–02:00 · นอกเวลานี้ลูกค้าสั่งไม่ได้ (เวลาไทย) · แก้ทีหลังได้ในหน้าร้านของฉัน" error={tried && hoursError ? hoursError : undefined}>
          <Input id="hours" value={hours} aria-invalid={(tried && Boolean(hoursError)) || undefined} onChange={(e) => setHours(e.target.value)} />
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

/** S2 ร้านของฉัน: การ์ดร้าน + 3 แท็บ — ภาพรวม (รายรับ/ขายดี/เงินเข้าออก) · ออเดอร์ · สินค้า */
type Tab = "overview" | "orders" | "products";
const TABS: { key: Tab; label: string }[] = [
  { key: "overview", label: "ภาพรวม" },
  { key: "orders", label: "ออเดอร์" },
  { key: "products", label: "สินค้า" },
];

export function ShopManageScreen({ initialTab = "overview" }: { initialTab?: Tab }) {
  const { data: shop, loading } = useQuery("my-shop", () => data.getMyShop());
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: orders } = useQuery("shop-orders", () => data.listShopOrders());
  // ของที่ลงขายในตลาด (คนละอย่างกับร้านค้าที่มีเมนู/รับออเดอร์) → บอกให้ชัดตอนยังไม่มีร้าน (D-127)
  const { data: myItems } = useQuery(!loading && !shop && me?.id ? `market:seller:${me.id}` : null, () => data.listMarketItems({ sellerId: me?.id ?? "" }));
  const update = useMutation(data.updateShop);
  const [tab, setTab] = useState<Tab>(initialTab);
  const [ofilter, setOfilter] = useState<OrderFilter>("all");
  // P-09: หน้า /shop/orders (เมนูล่าง "ออเดอร์") ใช้หัวข้อของตัวเอง ไม่ซ้ำกับ "ร้านของฉัน"
  const pageTitle = initialTab === "orders" ? "ออเดอร์ร้าน" : "ร้านของฉัน";

  if (loading && shop === undefined) return <PageSkeleton />;
  if (!shop) {
    const listed = myItems?.length ?? 0;
    return (
      <>
        <TopBar title={pageTitle} backHref="/profile" />
        <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
          <Goose state="market" size={130} decorative />
          <p className="text-lg font-semibold">ยังไม่ได้เปิดร้านค้า</p>
          <p className="max-w-[34ch] text-sm text-ink-muted">ร้านค้า = มีเมนูสินค้า รับออเดอร์ และจัดการออเดอร์ที่นี่ เหมาะกับคุกกี้ ขนม หรือของทำเองที่ขายประจำ</p>
          <Button asChild className="mt-3">
            <Link href="/shop/new">เปิดร้านค้า</Link>
          </Button>
        </div>
        {listed > 0 ? (
          <Card className="mx-4 mb-8 flex flex-col gap-2 p-4">
            <p className="font-semibold text-ink">คุณมีของลงขายในตลาด {listed} ชิ้น</p>
            <p className="text-sm text-ink-muted">ของในตลาดเป็นการลงขายทีละชิ้น ไม่ต้องเปิดร้าน · ดูและแก้ไขได้ที่หน้าโปรไฟล์ แท็บสินค้า</p>
            <Button asChild variant="secondary" size="sm" className="self-start">
              <Link href="/profile?tab=items">ดูของที่ลงขาย</Link>
            </Button>
          </Card>
        ) : null}
      </>
    );
  }

  const list = orders ?? [];
  const isHost = shop.ownerId === me?.id;
  const waiting = list.filter(isOpenOrder).length;
  const goOrders = (f: "unpaid" | "prepare" | "receipt") => {
    setOfilter(f);
    setTab("orders");
  };

  return (
    <>
      <TopBar title={pageTitle} backHref="/profile" />
      <div className="flex flex-col gap-4 px-4 pb-10 pt-1">
        <Card className="flex flex-col gap-3 p-4">
          <div className="flex items-center gap-3">
            <Thumb art={shop.category} photo={shop.photo} tone={shop.tone} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-semibold">{shop.name}</p>
              <p className="truncate text-sm text-ink-muted">{shop.location}</p>
              <p className="flex items-center gap-1 text-sm text-ink-soft">
                {shop.ratingCount ? (
                  <>
                    <StarGlyph className="text-[13px]" />
                    <b className="text-ink">{shop.rating.toFixed(1)}</b> {` (${shop.ratingCount} รีวิว)`}
                  </>
                ) : (orders ?? []).some((o) => o.status === "released") ? (
                  `ขายแล้ว ${(orders ?? []).filter((o) => o.status === "released").length} ออเดอร์ · ยังไม่มีรีวิว`
                ) : (
                  "ร้านใหม่ · ยังไม่มีรีวิว"
                )}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {shop.homemade ? (
                  <Badge tone="sun" size="sm">
                    ทำเอง
                  </Badge>
                ) : null}
                {shop.preorder ? (
                  <Badge tone="sky" size="sm">
                    รับพรีออเดอร์
                  </Badge>
                ) : null}
                <Badge tone={shop.delivery === "pickup" ? "grass" : shop.delivery === "both" ? "sky" : "orange"} size="sm">
                  {shop.delivery === "pickup" ? "ลูกค้ารับเอง" : shop.delivery === "both" ? "รับเอง/คนหิ้วส่ง" : "คนรับงานส่ง"}
                </Badge>
                <Badge tone={isHost ? "sun" : "neutral"} size="sm">
                  {isHost ? "เจ้าของร้าน" : "ผู้ช่วย"}
                </Badge>
              </div>
            </div>
          </div>
          <label htmlFor="shop-open" className="flex items-center justify-between rounded-xl bg-cream px-3 py-2.5">
            {/* R-02: สวิตช์เปิดอยู่แต่นอกเวลาที่ตั้ง = ลูกค้าสั่งไม่ได้ → บอกเจ้าของให้ตรง */}
            <span className="font-medium">
              {!shop.isOpen ? (
                "ร้านปิดชั่วคราว"
              ) : withinHours(shop.openHours) ? (
                "ร้านเปิดอยู่ รับออเดอร์"
              ) : (
                <>
                  นอกเวลาเปิด · ลูกค้าสั่งไม่ได้ตอนนี้
                  <span className="block text-xs font-normal text-ink-muted">ร้านรับออเดอร์ช่วง {shop.openHours} (แก้ได้ที่ “แก้ไข” ด้านล่าง)</span>
                </>
              )}
            </span>
            <Switch id="shop-open" checked={shop.isOpen} onCheckedChange={(v) => update.mutate({ isOpen: v })} />
          </label>
          {isHost ? <ShopSettingsCard shop={shop} /> : null}
          <Button asChild variant="secondary" size="sm">
            <Link href={`/food/${shop.id}`}>ดูหน้าร้านแบบที่ลูกค้าเห็น</Link>
          </Button>
        </Card>

        <div role="tablist" aria-label="เมนูจัดการร้าน" className="grid grid-cols-3 gap-1 rounded-full bg-cream-deep p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={tab === t.key}
              aria-controls="shop-panel"
              onClick={() => setTab(t.key)}
              className={cn(
                "press relative h-10 rounded-full text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                tab === t.key ? "bg-white text-ink shadow-soft" : "text-ink-muted",
              )}
            >
              {t.label}
              {t.key === "orders" && waiting ? (
                <span className="ml-1 inline-grid min-w-5 place-items-center rounded-full bg-orange-500 px-1 text-[11px] font-bold leading-5 text-ink">{waiting}</span>
              ) : null}
            </button>
          ))}
        </div>

        <div id="shop-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
          {tab === "overview" ? <ShopOverview orders={list} onGoOrders={goOrders} isHost={isHost} /> : null}
          {tab === "orders" ? <ShopOrders orders={list} filter={ofilter} onFilter={setOfilter} /> : null}
          {tab === "products" ? <ShopProducts shopId={shop.id} orders={list} homemade={Boolean(shop.homemade)} defaultAllergens={shop.allergens} /> : null}
        </div>
        <ResetDemoButton />
        <DemoBanner />
      </div>
    </>
  );
}
