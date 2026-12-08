"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { Check, Flag, SlidersHorizontal, ImagePlus, MapPin, MessageCircle, PencilLine, Plus, Search, Trash2, Truck } from "lucide-react";
import { ArtIcon } from "@/components/ui/art-icon";
import { cn } from "@/lib/utils";
import { data, useMutation, useQuery, type Listing, type ListingCategory, type ListingCondition } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { GateSheet, useCapabilities, RunnerModeNotice, useRunnerMode } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/ui/task-bits";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { ProductCard } from "@/features/market/market-cards";
import { PosterCarousel } from "@/features/home/poster-carousel";
import { MARKET_RULE, POSTERS } from "@/lib/market";
import { KeepWords } from "@/components/ui/keep-words";
import { categoryOf, CONDITION_LABEL, LISTING_CATEGORIES } from "@/features/market/listing-meta";

type SortKey = "all" | "popular" | "new" | "newbie" | "price-asc" | "price-desc";
const SORT_OPTIONS: { key: SortKey; label: string; hint: string }[] = [
  { key: "all", label: "ทั้งหมด", hint: "สินค้าทุกชิ้น เรียงตามความนิยม" },
  { key: "popular", label: "ขายดีที่สุด", hint: "ของที่คนในมอซื้อบ่อยที่สุด" },
  { key: "new", label: "ใหม่ล่าสุด", hint: "ประกาศที่เพิ่งลงขาย" },
  { key: "newbie", label: "ร้านมือใหม่", hint: "ร้านที่เพิ่งเปิดขายครั้งแรก" },
  { key: "price-asc", label: "ราคาต่ำ → สูง", hint: "ถูกสุดขึ้นก่อน" },
  { key: "price-desc", label: "ราคาสูง → ต่ำ", hint: "แพงสุดขึ้นก่อน" },
];
const QUICK_PRICES = [
  { max: 0, l: "ทุกราคา" },
  { max: 50, l: "ไม่เกิน ฿50" },
  { max: 100, l: "ไม่เกิน ฿100" },
  { max: 200, l: "ไม่เกิน ฿200" },
  { max: 500, l: "ไม่เกิน ฿500" },
  { max: 1000, l: "ไม่เกิน ฿1,000" },
];

/** ของกินแยกย่อย: ของคาว = อาหารจานหลัก · ของหวาน = ขนม · อื่น ๆ = เครื่องดื่ม */
const FOOD_SUBS = [
  { key: "savory", label: "ของคาว", cats: ["food"] },
  { key: "sweet", label: "ของหวาน", cats: ["snack"] },
  { key: "other", label: "อื่น ๆ", cats: ["drink"] },
] as { key: "savory" | "sweet" | "other"; label: string; cats: string[] }[];

/** M1 ตลาดนักศึกษา — ดูทั้งหมด (Other/View all): ค้นหา + เรียง + ทุกหมวด (ของกิน ขนม ของใช้ สติกเกอร์ ฯลฯ รวมกัน) */
export function MarketScreen() {
  // ของกิน = รวมขนมกับเครื่องดื่มเป็นหมวดเดียวในหน้าตลาด
  const categories = LISTING_CATEGORIES.filter((c) => c.key !== "snack" && c.key !== "drink");
  const params = useSearchParams();
  const { caps: sellCaps, guest: sellGuest, known: sellKnown } = useCapabilities();
  const sellerMode = useRunnerMode();
  const rawCat = params.get("category");
  const initialCat = rawCat === "snack" || rawCat === "drink" ? "food" : rawCat;
  const [cats, setCats] = useState<string[]>(categories.some((c) => c.key === initialCat) ? [initialCat as string] : []);
  const [sortKey, setSortKey] = useState<SortKey>(params.get("new") === "1" ? "newbie" : params.get("sort") === "new" ? "new" : "all");
  const [foodSub, setFoodSub] = useState<"all" | "savory" | "sweet" | "other">("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [inStock, setInStock] = useState(false);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDeferredValue(query);
  const category = cats.length === 1 ? cats[0] : "all";
  const newOnly = sortKey === "newbie";
  const serverSort = sortKey === "new" || sortKey === "newbie" ? "new" : "popular";
  const key = `market:all:${serverSort}:${newOnly}:${q}`;
  const { data: rawItems, loading } = useQuery(key, () => data.listMarketItems({ category: "all", sort: serverSort, newSellers: newOnly, query: q }));
  const lo = Number(minPrice) || 0;
  const hi = Number(maxPrice) || 0;
  const items = rawItems
    ?.filter((i) => {
      if (cats.length) {
        const ok = cats.some((c) => (c === "food" ? FOOD_SUBS.some((f) => f.cats.includes(i.category) && (cats.length > 1 || foodSub === "all" || f.key === foodSub)) : i.category === c));
        if (!ok) return false;
      }
      if (sortKey === "popular" && (i.soldCount ?? 0) < 30) return false;
      return i.price >= lo && (!hi || i.price <= hi) && (!inStock || i.status === "available");
    })
    .sort((a, b) => (sortKey === "price-asc" ? a.price - b.price : sortKey === "price-desc" ? b.price - a.price : 0));
  const activeFilters = (cats.length ? 1 : 0) + (lo || hi ? 1 : 0) + (inStock ? 1 : 0) + (sortKey !== "all" ? 1 : 0);
  const resetFilters = () => (setCats([]), setMinPrice(""), setMaxPrice(""), setInStock(false), setSortKey("all"), setFoodSub("all"));
  const { data: users } = useQuery("users", () => data.listUsers());

  return (
    <>
      <TopBar title="ตลาดนักศึกษา" subtitle={<ExampleTag label="สินค้าตัวอย่าง" className="mt-0.5" />} backHref="/" />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="flex items-center gap-2">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">ค้นหาในตลาด</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink" aria-hidden />
            <Input
              id="market-all-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="หาของกิน ขนม สติกเกอร์ หนังสือ…"
              className="rounded-2xl border-ink/5 pl-12 shadow-soft"
              type="search"
            />
          </label>
          <button
            type="button"
            onClick={() => setFilterOpen(true)}
            aria-haspopup="dialog"
            aria-label={activeFilters ? `ตัวกรอง (${activeFilters})` : "ตัวกรอง"}
            className={cn(
              "press relative grid size-12 shrink-0 place-items-center rounded-2xl shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
              activeFilters ? "bg-orange-500 text-ink" : "bg-white text-ink",
            )}
          >
            <SlidersHorizontal className="size-5" aria-hidden />
            {activeFilters ? <span className="absolute -right-1 -top-1 grid size-5 place-items-center rounded-full bg-red-600 text-[11px] font-bold text-white">{activeFilters}</span> : null}
          </button>
        </div>

        {/* หมวดสินค้า: วงกลมไอคอนเลื่อนซ้ายขวา */}
        <ul role="radiogroup" aria-label="หมวดสินค้า" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
          {[{ key: "all" as const, label: "ทั้งหมด", emoji: "✨", bg: "bg-orange-100" }, ...categories].map((c) => {
            const on = c.key === "all" ? cats.length === 0 : cats.length === 1 && cats[0] === c.key;
            return (
              <li key={c.key} className="shrink-0">
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => (setCats(c.key === "all" ? [] : [c.key]), setFoodSub("all"))}
                  className={cn(
                    "press flex h-12 items-center gap-2 rounded-full py-1 pl-1.5 pr-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                    on ? "bg-orange-500 text-ink shadow-soft" : "bg-white text-ink-soft shadow-soft",
                  )}
                >
                  <span className={cn("grid size-9 place-items-center rounded-full", on ? "bg-white/70" : c.bg)}>
                    <ArtIcon emoji={c.emoji} className="size-6" />
                  </span>
                  {c.label}
                </button>
              </li>
            );
          })}
        </ul>

        {cats.length === 1 && cats[0] === "food" ? (
          <div role="radiogroup" aria-label="ประเภทของกิน" className="no-scrollbar -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 pb-1">
            {([{ key: "all", label: "ทั้งหมด" }, ...FOOD_SUBS] as { key: "all" | "savory" | "sweet" | "other"; label: string }[]).map((f) => (
              <button
                key={f.key}
                type="button"
                role="radio"
                aria-checked={foodSub === f.key}
                onClick={() => setFoodSub(f.key)}
                className={cn(
                  "press h-9 shrink-0 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  foodSub === f.key ? "bg-orange-500 text-ink" : "bg-white text-ink-soft shadow-soft",
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
        ) : null}

        <div className="-mx-4 flex flex-col gap-5">
          <PosterCarousel posters={POSTERS} rule="ยกเว้นของผิดกฎหมาย และผิดกฎมหาลัย" />
        </div>

        <section aria-labelledby="market-list-title" className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-2">
            <h2 id="market-list-title" className="min-w-0 truncate text-lg font-semibold text-ink">
              {q ? `ผลค้นหา “${q}”` : cats.length === 0 ? "สินค้ายอดนิยม" : cats.length > 1 ? `${cats.length} หมวดที่เลือก` : categories.find((c) => c.key === category)?.label}
            </h2>
            {items ? <span className="shrink-0 pb-0.5 text-sm text-ink-muted">{items.length} รายการ</span> : null}
          </div>
          <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-1">
            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-haspopup="dialog"
              aria-label={activeFilters ? `ตัวกรอง (${activeFilters})` : "ตัวกรอง"}
              className={cn(
                "press relative grid size-10 shrink-0 place-items-center rounded-full shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                activeFilters ? "bg-orange-500 text-ink" : "bg-white text-ink",
              )}
            >
              <SlidersHorizontal className="size-[18px]" aria-hidden />
              {activeFilters ? <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full bg-red-600 text-[10px] font-bold text-white">{activeFilters}</span> : null}
            </button>
            <div role="radiogroup" aria-label="มุมมองสินค้า" className="flex gap-2">
              {(
                [
                  { key: "all", label: "ทั้งหมด" },
                  { key: "popular", label: "ขายดีที่สุด" },
                  { key: "new", label: "ใหม่ล่าสุด" },
                  { key: "newbie", label: "ร้านมือใหม่" },
                  { key: "price-asc", label: "ราคาถูก" },
                ] as { key: SortKey; label: string }[]
              ).map((o) => {
                const on = o.key === sortKey;
                return (
                  <button
                    key={o.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setSortKey(o.key)}
                    className={cn(
                      "press h-10 shrink-0 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                      on ? "bg-ink text-white" : "bg-white text-ink-soft shadow-soft",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={inStock}
                onClick={() => setInStock(!inStock)}
                className={cn(
                  "press flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  inStock ? "bg-grass-100 text-grass-700 ring-1 ring-grass-700/30" : "bg-white text-ink-soft shadow-soft",
                )}
              >
                {inStock ? <Check className="size-4" aria-hidden /> : null}
                พร้อมส่ง
              </button>
            </div>
          </div>
          {loading && !items ? (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-60 rounded-[22px]" />
              ))}
            </div>
          ) : items && items.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {items.map((item) => (
                <ProductCard key={item.id} item={item} seller={users?.find((u) => u.id === item.sellerId)} />
              ))}
            </div>
          ) : (
            <EmptyState goose={null} title="ไม่พบสินค้า" description="ลองคำค้นอื่น หรือเลือกทุกหมวด" />
          )}
        </section>
        <p className="text-center text-xs text-ink-muted">
          <KeepWords text={MARKET_RULE} />
        </p>
      </div>
      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent>
          <SheetTitle>ตัวกรอง</SheetTitle>
          <SheetDescription>ช่วยหาของที่ใช่เร็วขึ้น</SheetDescription>
          <div className="-mx-1 mt-3 flex max-h-[62vh] flex-col gap-3 overflow-y-auto px-1 pb-2">
            <section aria-labelledby="f-sort" className="flex flex-col gap-2.5 rounded-[22px] bg-cream p-3.5">
              <h3 id="f-sort" className="font-semibold text-ink">
                เรียงตาม
              </h3>
              <div role="radiogroup" aria-labelledby="f-sort" className="flex flex-wrap gap-2">
                {SORT_OPTIONS.map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    role="radio"
                    aria-checked={sortKey === o.key}
                    onClick={() => setSortKey(o.key)}
                    className={cn(
                      "press h-9 rounded-full px-3.5 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                      sortKey === o.key ? "bg-ink text-white" : "bg-white text-ink-soft shadow-soft",
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </section>

            <section aria-labelledby="f-cat" className="flex flex-col gap-2.5 rounded-[22px] bg-cream p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 id="f-cat" className="font-semibold text-ink">
                  หมวดหมู่ <span className="text-sm font-normal text-ink-muted">เลือกได้หลายหมวด</span>
                </h3>
                {cats.length ? (
                  <button type="button" onClick={() => (setCats([]), setFoodSub("all"))} className="text-sm font-semibold text-orange-700 underline-offset-2 hover:underline">
                    ล้าง
                  </button>
                ) : null}
              </div>
              <div role="group" aria-labelledby="f-cat" className="grid grid-cols-3 gap-2">
                {categories.map((c) => {
                  const on = cats.includes(c.key);
                  return (
                    <button
                      key={c.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => (setCats(on ? cats.filter((x) => x !== c.key) : [...cats, c.key]), setFoodSub("all"))}
                      className={cn(
                        "press relative flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[13px] font-semibold leading-tight outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                        on ? "bg-orange-100 text-ink ring-2 ring-orange-500" : "bg-white text-ink-soft shadow-soft",
                      )}
                    >
                      <span className={cn("grid size-10 place-items-center rounded-full", c.bg)}>
                        <ArtIcon emoji={c.emoji} className="size-6" />
                      </span>
                      {c.label}
                      {on ? (
                        <span className="absolute right-1.5 top-1.5 grid size-[18px] place-items-center rounded-full bg-orange-500 text-ink">
                          <Check className="size-3" strokeWidth={3} aria-hidden />
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="f-price" className="flex flex-col gap-2.5 rounded-[22px] bg-cream p-3.5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 id="f-price" className="font-semibold text-ink">
                  ช่วงราคา <span className="text-sm font-normal text-ink-muted">บาท</span>
                </h3>
                {lo || hi ? (
                  <button type="button" onClick={() => (setMinPrice(""), setMaxPrice(""))} className="text-sm font-semibold text-orange-700 underline-offset-2 hover:underline">
                    ล้าง
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <Input
                  aria-label="ราคาต่ำสุด"
                  inputMode="numeric"
                  placeholder="ต่ำสุด"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  className="h-11 rounded-2xl border-0 bg-white text-center shadow-soft"
                />
                <span className="text-ink-muted" aria-hidden>
                  –
                </span>
                <Input
                  aria-label="ราคาสูงสุด"
                  inputMode="numeric"
                  placeholder="สูงสุด"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  className="h-11 rounded-2xl border-0 bg-white text-center shadow-soft"
                />
              </div>
              <div role="group" aria-label="ราคาที่เลือกบ่อย" className="grid grid-cols-3 gap-2">
                {QUICK_PRICES.map((o) => {
                  const on = !lo && hi === o.max;
                  return (
                    <button
                      key={o.max}
                      type="button"
                      aria-pressed={on}
                      onClick={() => (setMinPrice(""), setMaxPrice(o.max ? String(o.max) : ""))}
                      className={cn(
                        "press h-9 rounded-full px-2 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                        on ? "bg-ink text-white" : "bg-white text-ink-soft shadow-soft",
                      )}
                    >
                      {o.l}
                    </button>
                  );
                })}
              </div>
            </section>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[22px] bg-cream p-3.5">
              <span>
                <span className="block font-semibold text-ink">ซ่อนของที่หมด / ติดจอง</span>
                <span className="block text-sm text-ink-muted">เห็นเฉพาะของที่สั่งได้เลย</span>
              </span>
              <input type="checkbox" role="switch" checked={inStock} onChange={(e) => setInStock(e.target.checked)} className="peer sr-only" />
              <span
                aria-hidden
                className="relative h-7 w-12 shrink-0 rounded-full bg-ink/20 transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-6 after:rounded-full after:bg-white after:shadow-soft after:transition-transform peer-checked:bg-orange-500 peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-orange-500/30"
              />
            </label>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={resetFilters}>
              ล้างตัวกรอง
            </Button>
            <Button onClick={() => setFilterOpen(false)}>ดู {items?.length ?? 0} รายการ</Button>
          </div>
        </SheetContent>
      </Sheet>
      {sellKnown && !sellGuest && sellCaps.isKmutt && sellerMode ? (
        <StickyAction>
          <Button asChild size="lg" className="w-full">
            <Link href="/market/new">
              <Plus aria-hidden /> ลงขายของ
            </Link>
          </Button>
        </StickyAction>
      ) : null}
    </>
  );
}

/** M2 รายละเอียดสินค้า: ผู้ซื้อ = นัดรับเอง หรือ ให้คนรับงานส่ง · เจ้าของ = แก้ไข/ขายแล้ว/ยกเลิกจอง/ลบ */
export function ListingScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: listing, loading } = useQuery(`listing:${id}`, () => data.getListing(id));
  const sellerId = listing?.sellerId;
  const { data: seller } = useQuery(sellerId ? `user:${sellerId}` : null, () => data.getUser(sellerId ?? ""));
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const openThread = useMutation(data.openThread);
  const create = useMutation(data.createTask);
  const setStatus = useMutation(data.setListingStatus);
  const remove = useMutation(data.deleteListing);
  const { caps, me, guest, known } = useCapabilities();
  const [gate, setGate] = useState(false);
  const { data: cart } = useQuery("cart", () => data.getCart());
  const [deliverOpen, setDeliverOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pickedTo, setTo] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  // ให้คนรับงานส่ง: ผู้ซื้อตั้งค่าหิ้วเอง (แนะนำ ฿15) + เลือกจุดส่งเอง เริ่มที่จุด "ส่งที่" ของผู้ใช้ (D-048)
  const runner = useRunnerFee(PRICING.marketDeliveryFee);

  if (loading && !listing) return <PageSkeleton />;
  if (!listing) return <EmptyState goose="error" title="ไม่พบสินค้านี้" description="อาจขายไปแล้วหรือถูกลบ" />;

  const cat = categoryOf(listing.category);
  const point = points?.find((p) => p.id === listing.pickupPointId);
  const mine = Boolean(me && listing.sellerId === me.id);
  const available = listing.status === "available";
  // บัญชีบุคคลทั่วไป: ตลาดนักศึกษาซื้อขายได้เฉพาะคน มจธ.
  const outsider = known && !guest && !caps.isKmutt;

  const chat = async () => {
    if (!caps.canRequest) return setGate(true);
    const existing = threads?.some((t) => t.listingId === listing.id);
    const res = await openThread.mutate({
      listingId: listing.id,
      userId: listing.sellerId,
      title: listing.title,
    });
    if (!res.ok) return;
    // ห้องใหม่: เติมข้อความเปิดเรื่องไว้ในช่องพิมพ์ (ผู้ซื้อแก้ได้ก่อนกดส่ง)
    const opener = `สนใจ “${listing.title}” ราคา ${baht(listing.price)} ยังอยู่ไหม`;
    router.push(existing ? `/chat/${res.value}` : `/chat/${res.value}?draft=${encodeURIComponent(opener)}`);
  };
  const to = pickedTo ?? cart?.pickupPointId ?? "pp-lecture";
  const samePoint = to === listing.pickupPointId;
  const antDeliver = () => {
    if (!caps.canRequest) return setGate(true);
    setDeliverOpen(true);
  };
  const confirmDeliver = async () => {
    setTried(true);
    if (!runner.ok || samePoint) return;
    const res = await create.mutate({
      kind: "market",
      title: listing.title,
      listingId: listing.id,
      pickup: {
        label: point?.name ?? "จุดนัดรับของผู้ขาย",
        pointId: listing.pickupPointId,
      },
      dropoff: {
        label: points?.find((p) => p.id === to)?.name ?? "จุดนัดรับ",
        pointId: to,
      },
      items: [{ name: listing.title, qty: 1, price: listing.price }],
      ...runner.input,
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };
  const changeStatus = async (status: "available" | "reserved" | "sold", done: string) => {
    if ((await setStatus.mutate(listing.id, status)).ok) toast(done, "success");
  };

  return (
    <>
      <TopBar
        title={listing.title}
        subtitle={mine ? `ประกาศของคุณ · ${cat.label}` : cat.label}
        backHref="/market"
        right={mine ? undefined : <IconButton aria-label="รายงานสินค้านี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=listing:${listing.id}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="relative">
          {listing.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่าง
            <img src={listing.photo} alt="" className="aspect-[4/3] w-full rounded-[22px] object-cover" />
          ) : (
            <Thumb emoji={cat.emoji} tone={listing.tone} className="aspect-square h-auto w-full rounded-xl p-16" />
          )}
          <ExampleTag className="absolute left-3 top-3" />
          {!available ? (
            <Badge tone={listing.status === "sold" ? "ink" : "sun"} className="absolute right-3 top-3">
              {listing.status === "sold" ? "ขายแล้ว" : "ติดจอง"}
            </Badge>
          ) : null}
        </div>
        <div>
          <p className="font-display text-3xl font-bold">{baht(listing.price)}</p>
          <h2 className="mt-1 text-2xl font-semibold leading-snug">{listing.title}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="grass">{CONDITION_LABEL[listing.condition]}</Badge>
            <Badge>{cat.label}</Badge>
            <Badge>ลงเมื่อ {timeAgo(listing.createdAt)}</Badge>
          </div>
        </div>
        {listing.description ? <p className="text-ink">{listing.description}</p> : null}
        <Card className="flex items-center gap-3 p-3">
          <MapPin className="size-5 shrink-0" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="block text-ink-muted">นัดรับที่</span>
            <span className="font-semibold">{point?.name}</span>
          </span>
        </Card>
        {mine ? (
          <Card tone="cream" className="flex flex-col gap-3 p-4">
            <p className="text-sm text-ink-soft">
              <b className="block text-ink">ประกาศของคุณ · {listing.status === "available" ? "เปิดขายอยู่" : listing.status === "reserved" ? "ติดจอง" : "ขายแล้ว"}</b>
              {listing.status === "available"
                ? "ผู้ซื้อทักแชทนัดรับ หรือให้คนรับงานไปรับจากคุณ · ขายนอกแอปแล้วกด “ขายแล้ว” ให้ประกาศปิด"
                : listing.status === "reserved"
                  ? "มีคนจองไว้ · ถ้าตกลงกันไม่ได้ กด “ยกเลิกจอง” ให้คนอื่นซื้อได้"
                  : "ประกาศปิดแล้ว ผู้ซื้อเห็นว่าขายแล้ว · มีของอีกชิ้นกด “เปิดขายอีกครั้ง”"}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <PencilLine aria-hidden /> แก้ไข
              </Button>
              <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setDeleteOpen(true)}>
                <Trash2 aria-hidden /> ลบ
              </Button>
            </div>
          </Card>
        ) : seller ? (
          <Card asChild interactive>
            <Link href={`/users/${seller.id}`} className="flex items-center gap-3 p-3">
              <Avatar name={seller.name} tone={seller.tone} src={seller.avatar} verified={seller.verified} />
              <span className="flex-1">
                <span className="block font-bold">{seller.name}</span>
                <span className="text-sm text-ink-muted">ดูหน้าร้าน · ติดตาม · รีวิว</span>
              </span>
              <RatingStars value={seller.rating} />
            </Link>
          </Card>
        ) : null}
        <DemoBanner />
        {mine ? null : outsider ? (
          <Notice tone="info" title="ตลาดนักศึกษาซื้อขายได้เฉพาะคน มจธ.">
            บุคคลทั่วไปดูสินค้าได้ แต่ซื้อหรือนัดรับไม่ได้ · จ้างฟรีแลนซ์นักศึกษา มจธ. ได้ทุกหมวด
          </Notice>
        ) : (
          <Notice tone="info">นัดรับเอง = ทักแชทแล้วจ่ายตอนเห็นของ · ให้คนรับงานส่ง = ราคาสินค้า + ค่าหิ้ว (คนรับงานเสนอ หรือตั้งเอง ~{baht(PRICING.marketDeliveryFee)}) จ่ายผ่านแอป ระบบถือเงินไว้จนคุณได้ของ</Notice>
        )}
      </div>
      {mine ? (
        <StickyAction className="flex gap-3">
          {listing.status === "available" ? (
            <Button size="lg" variant="secondary" className="flex-1" loading={setStatus.pending} onClick={() => changeStatus("sold", "ปิดประกาศแล้ว · ขายแล้ว")}>
              <Check aria-hidden /> ขายแล้ว
            </Button>
          ) : listing.status === "reserved" ? (
            <>
              <Button size="lg" variant="secondary" className="flex-1" loading={setStatus.pending} onClick={() => changeStatus("available", "ยกเลิกจองแล้ว ประกาศเปิดขายอีกครั้ง")}>
                ยกเลิกจอง
              </Button>
              <Button size="lg" className="flex-1" loading={setStatus.pending} onClick={() => changeStatus("sold", "ปิดประกาศแล้ว · ขายแล้ว")}>
                <Check aria-hidden /> ขายแล้ว
              </Button>
            </>
          ) : (
            <Button size="lg" className="flex-1" loading={setStatus.pending} onClick={() => changeStatus("available", "เปิดขายอีกครั้งแล้ว")}>
              เปิดขายอีกครั้ง
            </Button>
          )}
        </StickyAction>
      ) : !outsider && available ? (
        <StickyAction className="flex gap-3">
          <Button variant="secondary" size="lg" className="flex-1" onClick={chat} loading={openThread.pending}>
            <MessageCircle aria-hidden /> แชท · นัดรับเอง
          </Button>
          <Button size="lg" className="flex-1" onClick={antDeliver}>
            <Truck aria-hidden /> สั่ง · ไรเดอร์ส่งให้
          </Button>
        </StickyAction>
      ) : null}
      <Sheet open={deliverOpen} onOpenChange={setDeliverOpen}>
        <SheetContent>
          <SheetTitle>ให้คนรับงานไปรับแล้วมาส่ง</SheetTitle>
          <SheetDescription>
            คนรับงานไปรับ “{listing.title}” จากผู้ขายที่ {point?.name ?? "จุดนัดรับของผู้ขาย"} แล้วเอามาส่งให้คุณ · ประกาศจะติดจองไว้ให้คุณระหว่างนี้
          </SheetDescription>
          <div className="flex flex-col gap-4 py-4">
            <PickupPointPicker id="mk-deliver-to" value={to} onChange={setTo} label="ส่งให้ฉันที่" />
            {samePoint ? (
              <p role="alert" className="-mt-2 text-sm font-medium text-red-700">
                จุดเดียวกับที่ผู้ขายนัดรับ — กด “นัดรับเอง” ได้เลย ไม่ต้องจ้างส่ง
              </p>
            ) : null}
            <RunnerFeeField id="mk-fee" fee={runner} tried={tried} basis={`ไปรับจากผู้ขายแล้วมาส่ง ${baht(PRICING.marketDeliveryFee)}`} />
            <Card className="flex flex-col gap-2 p-4">
              <div className="flex justify-between text-ink-soft">
                <span>ราคาสินค้า</span>
                <span>{baht(listing.price)}</span>
              </div>
              <div className="flex justify-between text-ink-soft">
                <span>ค่าหิ้ว</span>
                <span>{runner.open ? "รอข้อเสนอ" : baht(runner.fee)}</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-line pt-2 text-lg font-bold">
                <span>รวม</span>
                <span>{runner.open ? `${baht(listing.price)} + ค่าหิ้ว` : baht(listing.price + runner.fee)}</span>
              </div>
              <p className="text-xs text-ink-muted">
                เมื่อคุณกด “ได้รับของแล้ว” ระบบโอน {baht(listing.price)} ให้ผู้ขาย และค่าหิ้ว
                {runner.open ? "ตามข้อเสนอที่คุณเลือก" : ` ${baht(runner.fee)}`}
                ให้คนรับงาน · คนรับงานไม่ต้องสำรองจ่ายค่าของ
              </p>
            </Card>
            <Button id="mk-deliver-post" size="lg" className="w-full" onClick={confirmDeliver} loading={create.pending} disabled={samePoint}>
              {runner.open ? "โพสต์งาน · รอคนเสนอราคา" : `โพสต์งาน · ${baht(listing.price + runner.fee)}`}
            </Button>
            <p className="-mt-2 text-center text-xs text-ink-muted">ยังไม่ต้องจ่ายจนกว่าจะเลือกคนรับงาน · ระบบถือเงินไว้จนคุณได้ของ</p>
          </div>
        </SheetContent>
      </Sheet>
      {mine ? (
        <>
          <EditListingSheet key={`${listing.title}|${listing.price}|${listing.description}`} listing={listing} open={editOpen} onOpenChange={setEditOpen} />
          <ConfirmDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            title={`ลบ “${listing.title}”?`}
            description="ประกาศจะหายจากตลาดและหน้าร้านของคุณ · แชทเดิมยังอยู่ · ลบแล้วกู้คืนไม่ได้"
            confirmLabel="ลบประกาศ"
            cancelLabel="ไม่ลบ"
            onConfirm={async () => {
              if (!(await remove.mutate(listing.id)).ok) return false;
              toast("ลบประกาศแล้ว", "info");
              router.replace("/market");
            }}
          />
        </>
      ) : null}
      <GateSheet need="request" open={gate} onOpenChange={setGate} />
    </>
  );
}

/** เจ้าของแก้ชื่อ ราคา รายละเอียด */
function EditListingSheet({ listing, open, onOpenChange }: { listing: Listing; open: boolean; onOpenChange: (v: boolean) => void }) {
  const update = useMutation(data.updateListing);
  const [title, setTitle] = useState(listing.title);
  const [price, setPrice] = useState(String(listing.price));
  const [description, setDescription] = useState(listing.description);
  const [tried, setTried] = useState(false);
  const priceNum = Number(price);
  const errors = {
    title: tried && title.trim().length < 3 ? "ตั้งชื่อสินค้าอย่างน้อย 3 ตัวอักษร" : undefined,
    price: tried && !(priceNum >= 1 && priceNum <= 100000) ? "ราคา ฿1–100,000" : undefined,
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <form
          className="flex flex-col gap-4 pb-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (title.trim().length < 3 || !(priceNum >= 1 && priceNum <= 100000)) return;
            if (
              !(
                await update.mutate(listing.id, {
                  title,
                  price: priceNum,
                  description,
                })
              ).ok
            )
              return;
            toast("บันทึกประกาศแล้ว", "success");
            onOpenChange(false);
          }}
        >
          <div>
            <SheetTitle>แก้ไขประกาศ</SheetTitle>
            <SheetDescription>ผู้ซื้อเห็นข้อมูลใหม่ทันที · ระบบตรวจข้อความอัตโนมัติ</SheetDescription>
          </div>
          <Field label="ชื่อสินค้า" htmlFor="le-title" error={errors.title}>
            <Input id="le-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} aria-invalid={Boolean(errors.title)} />
          </Field>
          <Field label="ราคา (บาท)" htmlFor="le-price" error={errors.price}>
            <Input id="le-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} aria-invalid={Boolean(errors.price)} />
          </Field>
          <Field label="รายละเอียด" htmlFor="le-desc" optional>
            <Textarea id="le-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} placeholder="ตำหนิ อายุการใช้งาน ของแถม" />
          </Field>
          <Button type="submit" size="lg" loading={update.pending}>
            บันทึก
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/** M3 ลงขาย */
export function NewListingScreen() {
  const sellerMode = useRunnerMode();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState<ListingCondition>("good");
  const [category, setCategory] = useState<ListingCategory>("book");
  const [description, setDescription] = useState("");
  const [point, setPoint] = useState("pp-library");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createListing);
  const { caps, guest, known } = useCapabilities();

  const priceNum = Number(price);
  const errors = {
    title: tried && title.trim().length < 3 ? "ตั้งชื่อสินค้าอย่างน้อย 3 ตัวอักษร" : undefined,
    price: tried && !(priceNum > 0) ? "ใส่ราคามากกว่า 0" : undefined,
    ack: tried && !ack ? "ยืนยันกฎก่อนลงขาย" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (title.trim().length < 3 || !(priceNum > 0) || !ack) return;
    const res = await create.mutate({
      title: title.trim(),
      price: Math.round(priceNum),
      condition,
      category,
      description: description.trim(),
      pickupPointId: point,
    });
    if (res.ok) {
      toast("ลงขายแล้ว", "success");
      router.replace(`/market/${res.value.id}`);
    }
  };

  // ขายของ = งานของผู้ให้บริการ → ต้องอยู่โหมดรับงาน (D-058)
  if (known && !guest && caps.isKmutt && !sellerMode)
    return (
      <>
        <TopBar title="ลงขายของ" backHref="/market" />
        <div className="px-4 pt-2">
          <RunnerModeNotice what="ลงขายของในตลาดนักศึกษา" />
        </div>
      </>
    );

  if (known && !guest && !caps.isKmutt)
    return (
      <>
        <TopBar title="ลงขายของ" backHref="/market" />
        <div className="px-4 pt-2">
          <Notice tone="info" title="ตลาดนักศึกษาซื้อขายได้เฉพาะคน มจธ.">
            บุคคลทั่วไปลงขายหรือซื้อในตลาดไม่ได้ · จ้างฟรีแลนซ์นักศึกษา มจธ. ได้ทุกหมวด
          </Notice>
        </div>
      </>
    );

  return (
    <FlowPage
      title="ลงขายของ"
      backHref="/market"
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            ลงขาย
          </Button>
        </StickyAction>
      }
    >
      <button
        type="button"
        disabled
        className="flex min-h-28 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong bg-white text-sm font-semibold text-ink-muted"
      >
        <ImagePlus className="size-7 text-ink" aria-hidden />
        เพิ่มรูปสินค้า
        <span className="text-xs font-medium">เพิ่มรูปได้เร็ว ๆ นี้ · ตอนนี้ใช้ภาพตามหมวด</span>
      </button>
      <FormSection>
        <Field label="ชื่อสินค้า" htmlFor="ls-title" error={errors.title}>
          <Input id="ls-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น หนังสือฟิสิกส์ 1 มือสอง" aria-invalid={Boolean(errors.title)} maxLength={60} />
        </Field>
        <Field label="ราคา (บาท)" htmlFor="ls-price" error={errors.price}>
          <Input id="ls-price" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))} placeholder="0" aria-invalid={Boolean(errors.price)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="หมวด" htmlFor="ls-cat">
            <Select id="ls-cat" value={category} onChange={(e) => setCategory(e.target.value as ListingCategory)}>
              {LISTING_CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="สภาพ" htmlFor="ls-cond">
            <Select id="ls-cond" value={condition} onChange={(e) => setCondition(e.target.value as ListingCondition)}>
              {Object.entries(CONDITION_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="รายละเอียด" htmlFor="ls-desc" optional>
          <Textarea id="ls-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="ตำหนิ อายุการใช้งาน ของแถม" maxLength={300} />
        </Field>
        <PickupPointPicker value={point} onChange={setPoint} label="จุดนัดรับ" />
      </FormSection>
      <Notice tone="safety" title="ห้ามขายสินค้าต้องห้าม">
        เช่น ของผิดกฎหมาย ยา บุหรี่ไฟฟ้า อาวุธ และรับทำการบ้าน/ขายข้อสอบ (ทุจริตการศึกษา)
      </Notice>
      <RuleAck id="ls-ack" checked={ack} onChange={setAck} error={errors.ack}>
        สินค้านี้ไม่ผิดกฎ และฉันเป็นเจ้าของจริง
      </RuleAck>
    </FlowPage>
  );
}
