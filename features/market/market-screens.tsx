"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { Flag, ImagePlus, LayoutGrid, MapPin, MessageCircle, Plus, Search, Truck } from "lucide-react";
import { data, useMutation, useQuery, type ListingCategory, type ListingCondition } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { PRICING } from "@/lib/pricing";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { RuleAck } from "@/components/ui/rule-ack";
import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/ui/task-bits";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { ProductCard } from "@/features/market/market-cards";
import { MARKET_CATEGORIES, MARKET_RULE, marketCategoryOf, POSTERS } from "@/lib/market";
import { CategoryArt } from "@/components/ui/market-art";
import { Section } from "@/components/ui/section";
import { PosterCarousel } from "@/features/home/poster-carousel";
import { CategoryPill, EmptyCategory, PopularCarousel, StudentShops } from "@/features/market/market-home";
import { KeepWords } from "@/components/ui/keep-words";
import { categoryOf, CONDITION_LABEL, LISTING_CATEGORIES } from "@/features/market/listing-meta";

/**
 * M1 ตลาดนักศึกษา — หน้าแรกของตลาด (เข้าจากเมนู "ตลาด" บนหน้าแรก)
 * ค้นหา → โปสเตอร์ → หมวด → ขายดีตอนนี้ → ร้านของนักศึกษา → สินค้าทั้งหมด (เรียง/กรอง)
 * ระหว่างค้นหา ซ่อนโปสเตอร์/ขายดี/ร้าน ให้เหลือแค่ผลลัพธ์
 */
export function MarketScreen() {
  const params = useSearchParams();
  const initialCat = params.get("category");
  const [category, setCategory] = useState<ListingCategory | "all">(
    LISTING_CATEGORIES.some((c) => c.key === initialCat) ? (initialCat as ListingCategory) : "all",
  );
  const [sort, setSort] = useState<"popular" | "new">(params.get("sort") === "new" ? "new" : "popular");
  const [newOnly, setNewOnly] = useState(params.get("new") === "1");
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDeferredValue(query);
  const searching = q.trim().length > 0;
  const key = `market:all:${category}:${sort}:${newOnly}:${q}`;
  const { data: items, loading } = useQuery(key, () => data.listMarketItems({ category, sort, newSellers: newOnly, query: q }));
  const { data: popular } = useQuery(`market:popular:${category}`, () => data.listMarketItems({ category, sort: "popular", limit: 8 }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const userOf = (id: string) => users?.find((u) => u.id === id);
  const catLabel = category === "all" ? "" : marketCategoryOf(category).label;

  return (
    <>
      <TopBar title="ตลาดนักศึกษา" subtitle={<ExampleTag label="สินค้าตัวอย่าง" className="mt-0.5" />} backHref="/" />
      <div className="flex flex-col gap-5 pb-action">
        <label className="relative mx-4 block">
          <span className="sr-only">ค้นหาในตลาด</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            id="market-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="หาของกิน ขนม สติกเกอร์ หนังสือ…"
            className="rounded-full border border-line pl-12 shadow-soft"
            type="search"
            enterKeyHint="search"
          />
        </label>

        {searching ? null : <PosterCarousel posters={POSTERS} rule="ยกเว้นของผิดกฎหมาย และผิดกฎมหาลัย" />}

        <div role="radiogroup" aria-label="เลือกหมวดหมู่สินค้า" className="no-scrollbar -mt-1 flex gap-2.5 overflow-x-auto px-4 pb-2 pt-1">
          <CategoryPill selected={category === "all"} label="ทุกหมวด" onClick={() => setCategory("all")}>
            <LayoutGrid className="size-5 text-orange-600" strokeWidth={2.2} aria-hidden />
          </CategoryPill>
          {MARKET_CATEGORIES.map((c) => (
            <CategoryPill key={c.key} selected={category === c.key} label={c.label} onClick={() => setCategory(c.key)}>
              <CategoryArt kind={c.key} className="size-8" />
            </CategoryPill>
          ))}
        </div>

        {searching ? null : (
          <>
            <Section id="market-popular" className="[&>div:first-child]:px-4" title="ขายดีตอนนี้">
              <p className="-mt-3 px-4 text-sm text-ink-muted">{catLabel ? `${catLabel}ที่` : "ของที่"}คนในมอซื้อบ่อยที่สุด</p>
              {popular ? (
                popular.length ? (
                  <PopularCarousel items={popular} userOf={userOf} />
                ) : (
                  <EmptyCategory label={catLabel} />
                )
              ) : (
                <div className="flex justify-center gap-3 overflow-hidden pt-8">
                  <Skeleton className="h-64 w-[168px] shrink-0 rounded-[28px]" />
                  <Skeleton className="h-64 w-[168px] shrink-0 rounded-[28px]" />
                  <Skeleton className="h-64 w-[168px] shrink-0 rounded-[28px]" />
                </div>
              )}
            </Section>
            {category === "all" ? <StudentShops /> : null}
          </>
        )}

        <section aria-labelledby="market-all-title" className="flex flex-col gap-3 px-4">
          <h2 id="market-all-title" className="text-lg font-semibold text-ink">
            {searching ? `ผลการค้นหา “${q.trim()}”` : catLabel ? `${catLabel}ทั้งหมด` : "สินค้าทั้งหมด"}
          </h2>
          <div role="radiogroup" aria-label="เรียงสินค้า" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <Chip role="radio" selected={sort === "popular" && !newOnly} onClick={() => (setSort("popular"), setNewOnly(false))}>
              ขายดี
            </Chip>
            <Chip role="radio" selected={sort === "new" && !newOnly} onClick={() => (setSort("new"), setNewOnly(false))}>
              ใหม่ล่าสุด
            </Chip>
            <Chip role="radio" selected={newOnly} onClick={() => (setSort("new"), setNewOnly(true))}>
              ร้านมือใหม่
            </Chip>
          </div>
          {loading && !items ? (
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-60 rounded-[22px]" />
              ))}
            </div>
          ) : items && items.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 pt-1">
              {items.map((item) => (
                <ProductCard key={item.id} item={item} seller={userOf(item.sellerId)} />
              ))}
            </div>
          ) : (
            <EmptyState goose={null} title="ไม่พบสินค้า" description="ลองคำค้นอื่น หรือเลือกทุกหมวด" />
          )}
          <p className="text-center text-xs text-ink-muted">
            <KeepWords text={MARKET_RULE} />
          </p>
        </section>
      </div>
      <StickyAction>
        <Button asChild size="lg" className="w-full">
          <Link href="/market/new">
            <Plus aria-hidden /> ลงขายของ
          </Link>
        </Button>
      </StickyAction>
    </>
  );
}

/** M2 รายละเอียดสินค้า: นัดรับเอง หรือ ให้มดส่ง */
export function ListingScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: listing, loading } = useQuery(`listing:${id}`, () => data.getListing(id));
  const sellerId = listing?.sellerId;
  const { data: seller } = useQuery(sellerId ? `user:${sellerId}` : null, () => data.getUser(sellerId ?? ""));
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: me } = useQuery("me", () => data.getMe());
  const openThread = useMutation(data.openThread);
  const create = useMutation(data.createTask);

  if (loading && !listing) return <PageSkeleton />;
  if (!listing) return <EmptyState goose="error" title="ไม่พบสินค้านี้" description="อาจขายไปแล้วหรือถูกลบ" />;

  const cat = categoryOf(listing.category);
  const point = points?.find((p) => p.id === listing.pickupPointId);
  const mine = listing.sellerId === me?.id;
  const available = listing.status === "available";

  const chat = async () => {
    const res = await openThread.mutate({ listingId: listing.id, userId: listing.sellerId, title: listing.title });
    if (res.ok) router.push(`/chat/${res.value}`);
  };
  const antDeliver = async () => {
    const res = await create.mutate({
      kind: "market",
      title: listing.title,
      listingId: listing.id,
      pickup: { label: point?.name ?? "จุดนัดรับของผู้ขาย", pointId: listing.pickupPointId },
      dropoff: { label: "ใต้อาคารเรียนรวม", pointId: "pp-lecture" },
      items: [{ name: listing.title, qty: 1, price: listing.price }],
      fee: PRICING.marketDeliveryFee,
    });
    if (res.ok) router.push(`/tasks/${res.value.id}`);
  };

  return (
    <>
      <TopBar
        title={listing.title}
        subtitle={cat.label}
        backHref="/market"
        right={<IconButton aria-label="รายงานสินค้านี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=listing:${listing.id}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="relative">
          <Thumb icon={cat.icon} tone={listing.tone} className="aspect-square h-auto w-full rounded-xl p-16" />
          <ExampleTag className="absolute left-3 top-3" />
          {!available ? (
            <Badge tone={listing.status === "sold" ? "ink" : "sun"} className="absolute right-3 top-3">
              {listing.status === "sold" ? "ขายแล้ว" : "ติดจอง"}
            </Badge>
          ) : null}
        </div>
        <div>
          <p className="font-display text-3xl font-bold">{baht(listing.price)}</p>
          <h2 className="mt-1 text-xl font-bold">{listing.title}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone="grass">{CONDITION_LABEL[listing.condition]}</Badge>
            <Badge>{cat.label}</Badge>
            <Badge>ลงเมื่อ {timeAgo(listing.createdAt)}</Badge>
          </div>
        </div>
        <p className="text-ink">{listing.description}</p>
        <Card className="flex items-center gap-3 p-3">
          <MapPin className="size-5 shrink-0" aria-hidden />
          <span className="flex-1 text-sm">
            <span className="block text-ink-muted">นัดรับที่</span>
            <span className="font-semibold">{point?.name}</span>
          </span>
        </Card>
        {seller ? (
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
        <Notice tone="info">
          ให้มดส่ง = ราคาสินค้า + ค่าหิ้ว {baht(PRICING.marketDeliveryFee)} เงินพักกลางจนคุณได้ของ
        </Notice>
      </div>
      {!mine && available ? (
        <StickyAction className="flex gap-3">
          <Button variant="secondary" size="lg" className="flex-1" onClick={chat} loading={openThread.pending}>
            <MessageCircle aria-hidden /> นัดรับเอง
          </Button>
          <Button size="lg" className="flex-1" onClick={antDeliver} loading={create.pending}>
            <Truck aria-hidden /> ให้มดส่ง
          </Button>
        </StickyAction>
      ) : null}
    </>
  );
}

/** M3 ลงขาย */
export function NewListingScreen() {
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

  const priceNum = Number(price);
  const errors = {
    title: tried && title.trim().length < 3 ? "ตั้งชื่อสินค้าอย่างน้อย 3 ตัวอักษร" : undefined,
    price: tried && !(priceNum > 0) ? "ใส่ราคามากกว่า 0" : undefined,
    ack: tried && !ack ? "ยืนยันกฎก่อนลงขาย" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (title.trim().length < 3 || !(priceNum > 0) || !ack) return;
    const res = await create.mutate({ title: title.trim(), price: Math.round(priceNum), condition, category, description: description.trim(), pickupPointId: point });
    if (res.ok) {
      toast("ลงขายแล้ว", "success");
      router.replace(`/market/${res.value.id}`);
    }
  };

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
        <span className="text-xs font-medium">อัปโหลดรูปจริงเปิดในเฟส 6</span>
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
