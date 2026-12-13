"use client";

import { usePageTitle } from "@/lib/use-page-title";
import { nextOpenLabel } from "@/lib/store-hours";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Bike, Clock, DoorOpen, MapPin, Plus, Store as StoreIcon, TriangleAlert, Users } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { TONE_SOFT_BG } from "@/lib/services";
import { useCapabilities } from "@/components/ui/access";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FavoriteButton } from "@/features/food/favorite-button";
import { ExampleTag } from "@/components/ui/example-tag";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/ui/task-bits";
import { FoodArt, Thumb } from "@/components/ui/thumb-art";
import { StorefrontArt } from "@/components/ui/storefront-art";
import { TopBar } from "@/components/ui/top-bar";
import { Button } from "@/components/ui/button";
import { isPickupShop, shopPickupName } from "@/features/food/store-card";
import { cn } from "@/lib/utils";
import { useNow } from "@/lib/use-now";

export function StoreScreen() {
  const { storeId } = useParams<{ storeId: string }>();
  const roundId = useSearchParams().get("round");
  const { data: store, loading } = useQuery(`store:${storeId}`, () => data.getStore(storeId));
  const { data: menu } = useQuery(`menu:${storeId}`, () => data.listMenu(storeId));
  const { data: rounds } = useQuery(roundId ? "rounds" : null, () => data.listRounds());
  const { me } = useCapabilities();
  // สั่งรวมรอบ: ค่าหิ้วเป็นของรอบ (หารกันแล้ว) ไม่ใช่ค่าหิ้วแนะนำของร้าน
  const round = roundId ? rounds?.find((r) => r.id === roundId) : undefined;
  const now = useNow(30_000);
  const roundLeft = Boolean(round && now && Date.parse(round.departAt) <= now);

  const [sec, setSec] = useState<string>("all");
  usePageTitle(store?.name);
  if (loading && !store) return <PageSkeleton />;
  if (!store)
    return (
      <>
        <TopBar title="ไม่พบร้าน" backHref="/food" />
        <EmptyState
          goose="error"
          title="ไม่พบร้านนี้"
          description="ร้านอาจปิดหรือถูกลบไปแล้ว"
          action={
            <Button asChild>
              <Link href="/food">ดูร้านอื่น</Link>
            </Button>
          }
        />
      </>
    );

  const bestIds = new Set(
    (menu ?? [])
      .filter((m) => m.popular && !m.soldOut)
      .slice(0, 8)
      .map((m) => m.id),
  );
  const sections = Array.from(new Set(menu?.filter((m) => !(m.section === "ขายดี" && bestIds.has(m.id))).map((m) => m.section) ?? []));
  // เมนูขายดี: เมนูที่ร้านติดป้ายขายดี (สั่งได้อยู่) เรียงไม่เกิน 8 อัน
  const best = (menu ?? []).filter((m) => m.popular && !m.soldOut).slice(0, 8);
  const shownSections = sec === "all" ? sections : sections.filter((x) => x === sec);
  // ร้านนักศึกษา: โชว์เป็นการ์ดสินค้า (กริด) + สินค้ามาใหม่ แทนรายการยาว
  const shop = Boolean(store.ownerId);
  // ร้านของฉันเอง: สั่งเองไม่ได้ → ซ่อนปุ่ม + และบอกว่าลูกค้าจะเห็นปุ่มสั่งตรงนี้
  const mine = Boolean(store.ownerId && me && store.ownerId === me.id);
  const fresh = shop
    ? (menu ?? [])
        .filter((m) => !m.soldOut)
        .slice(-6)
        .reverse()
    : [];

  return (
    <>
      <TopBar title={store.name} subtitle={store.location} backHref="/food" />
      <div className="flex flex-col gap-5 px-4 pb-action">
        <div className={cn("relative grid h-36 place-items-center overflow-hidden rounded-xl border border-line", TONE_SOFT_BG[store.tone])}>
          {store.banner ? (
            // eslint-disable-next-line @next/next/no-img-element -- แบนเนอร์/โลโก้ร้านที่ร้านให้มา (public/brand/stores)
            <img src={store.banner} alt="" className="absolute inset-0 size-full scale-125 object-cover opacity-40 blur-sm" />
          ) : null}
          {store.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- โลโก้ร้าน
            <img src={store.logo} alt={`โลโก้ ${store.name}`} className="relative size-28 rounded-full object-cover shadow-soft ring-4 ring-white" />
          ) : store.photo && store.canteen === "campus" ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปปกร้านที่ทีมส่งมา (public/brand/stores)
            <img src={store.photo} alt="" className="absolute inset-0 size-full object-cover" />
          ) : store.canteen ? (
            <StorefrontArt name={store.name} tone={store.tone} category={store.category} emoji={store.counterEmoji} fit="contain" className="absolute inset-0 size-full bg-cream" />
          ) : store.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปปกร้านตัวอย่างใน public/food (CC0)
            <img src={store.photo} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <FoodArt kind={store.category} className="size-28" />
          )}
          <ExampleTag className="absolute left-3 top-3" />
          <FavoriteButton ownerId={store.ownerId} storeId={store.id} name={store.name} className="absolute right-3 top-3" />
          {!store.isOpen ? (
            <span className="absolute inset-0 grid place-items-center bg-ink/55">
              <span className="rounded-full border border-line bg-white px-4 py-1.5 font-bold text-ink">{`ปิดอยู่ · ${nextOpenLabel(store.openHours) ?? `เปิด ${store.openHours}`}`}</span>
            </span>
          ) : null}
        </div>
        {store.banner ? (
          <section aria-label="แบนเนอร์เมนูร้าน" className="no-scrollbar -mt-2 overflow-x-auto rounded-xl border border-line bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element -- แบนเนอร์เมนูที่ร้านให้มา · เลื่อนดูตามแนวนอน */}
            <img src={store.banner} alt={`เมนู ${store.name}`} className="h-32 w-auto min-w-full max-w-none object-cover" />
          </section>
        ) : null}
        <div className="flex flex-col gap-2">
          <p className="text-ink-soft">{store.tagline}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1">
              {store.ratingCount ? (
                <>
                  <RatingStars value={store.rating} /> ({store.ratingCount})
                </>
              ) : store.canteen ? (
                "ยังไม่มีรีวิว"
              ) : (
                "ร้านใหม่ · ยังไม่มีรีวิว"
              )}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden /> {store.etaMin} นาที
            </span>
            {isPickupShop(store) ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden /> รับเองที่ {shopPickupName(store)}
              </span>
            ) : store.ownerId && store.delivery === "both" ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden /> รับเองที่ {shopPickupName(store)} หรือให้คนหิ้วส่ง
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Bike className="size-4" aria-hidden /> {round && !roundLeft ? `ค่าหิ้วรอบนี้ ${baht(round.feeShare)}` : `ค่าหิ้วแนะนำ ${baht(store.fee)}`}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <DoorOpen className="size-4" aria-hidden /> {store.openHours}
            </span>
          </div>
        </div>

        {mine ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-sun-100 p-3 text-sm font-medium text-ink">
            <span>สินค้าของร้านคุณ · ลูกค้าเห็นปุ่มสั่งตรงนี้</span>
            <Link href="/shop/manage" className="shrink-0 font-semibold text-orange-700 underline-offset-2 hover:underline">
              จัดการร้าน
            </Link>
          </div>
        ) : null}
        {store.ownerId ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-grass-100 p-3 text-sm text-ink-soft">
            <p className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
              <StoreIcon className="size-4" aria-hidden /> ร้านของนักศึกษา มจธ.
              {store.homemade ? (
                <Badge tone="sun" size="sm">
                  ทำเอง
                </Badge>
              ) : null}
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {store.delivery === "pickup"
                ? `รับเองที่ ${shopPickupName(store)} · ไม่มีค่าหิ้ว`
                : store.delivery === "both"
                  ? `รับเองที่ ${shopPickupName(store)} (ไม่มีค่าหิ้ว) หรือให้คนรับงานมารับแล้วส่งให้คุณ`
                  : "คนรับงานมารับที่ร้านแล้วส่งให้คุณ"}
            </p>
            {store.allergens ? (
              <p className="flex items-start gap-1.5">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden /> อาจมีส่วนผสมของ {store.allergens}
              </p>
            ) : null}
          </div>
        ) : null}
        {roundId ? (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-sky-100 p-3 text-sm font-semibold text-ink">
            <Users className="size-5 shrink-0" aria-hidden />
            {roundLeft
              ? "รอบนี้ออกไปแล้ว — เมนูที่เลือกจะเป็นออเดอร์ปกติ"
              : round
                ? `กำลังสั่งรวมรอบ ออก ${clock(round.departAt)} · ค่าหิ้ว ${baht(round.feeShare)} · เมนูที่เลือกจะไปกับคนรับงานรอบนี้`
                : "กำลังสั่งรวมรอบ — เมนูที่เลือกจะไปกับคนรับงานรอบนี้"}
          </div>
        ) : null}
        {sections.length > 1 ? (
          <div role="radiogroup" aria-label="หมวดเมนู" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {["all", ...sections].map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={sec === x}
                onClick={() => setSec(x)}
                className={cn(
                  "press h-10 shrink-0 rounded-full px-4 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  sec === x ? "bg-ink text-white" : "bg-white text-ink-soft shadow-soft",
                )}
              >
                {x === "all" ? "ทั้งหมด" : x}
              </button>
            ))}
          </div>
        ) : null}
        {shop && fresh.length && sec === "all" ? (
          <section aria-labelledby="fresh-items" className="flex flex-col gap-2.5">
            <h2 id="fresh-items" className="text-lg font-bold text-ink">
              สินค้ามาใหม่
            </h2>
            <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
              {fresh.map((m) => (
                <li key={m.id} className="relative w-[148px] shrink-0 snap-start">
                  <Link
                    href={`/food/${store.id}/${m.id}${roundId ? `?round=${roundId}` : ""}`}
                    className="press group flex flex-col rounded-[22px] bg-white p-2 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
                  >
                    <span className="relative block aspect-square overflow-hidden rounded-[16px] bg-cream">
                      {m.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าของร้าน
                        <img loading="lazy" decoding="async" src={m.photo} alt="" className="size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                      ) : (
                        <span className="grid size-full place-items-center">
                          <Thumb art={m.custom ? undefined : m.art} emoji={m.custom ? "📝" : undefined} tone={store.tone} size="lg" />
                        </span>
                      )}
                    </span>
                    <span className="mt-2 line-clamp-2 min-h-10 px-0.5 text-sm font-semibold leading-snug text-ink">{m.name}</span>
                    <span className="px-0.5 text-base font-bold text-orange-600">{baht(m.price)}</span>
                  </Link>
                  <FavoriteButton ownerId={store.ownerId} itemId={m.id} name={m.name} className="absolute right-3.5 top-3.5 z-10 size-8" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {best.length && sec === "all" ? (
          <section aria-labelledby="best-sellers" className="flex flex-col gap-3">
            <div className="flex items-end justify-between">
              <div>
                <h2 id="best-sellers" className="text-lg font-bold text-ink">
                  เมนูขายดี
                </h2>
                <p className="text-sm text-ink-muted">ที่คนสั่งกันเยอะที่สุดในร้านนี้</p>
              </div>
            </div>
            <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-3 pt-1">
              {best.map((m, i) => {
                const disabled = !store.isOpen;
                const card = (
                  <>
                    <span className="relative block aspect-[4/3] overflow-hidden rounded-[18px] bg-cream">
                      {m.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element -- รูปเมนูตัวอย่าง
                        <img
                          loading="lazy"
                          decoding="async"
                          src={m.photo}
                          alt=""
                          className={cn("size-full object-cover transition-transform duration-500 group-hover:scale-105", disabled && "grayscale")}
                        />
                      ) : (
                        <span className="grid size-full place-items-center">
                          <Thumb art={m.custom ? undefined : m.art} emoji={m.custom ? "📝" : undefined} tone={store.tone} size="lg" />
                        </span>
                      )}
                      <span className={cn("absolute left-2 top-2 rounded-full px-2.5 py-0.5 text-[11px] font-bold shadow-soft", i === 0 ? "bg-red-600 text-white" : "bg-sun-300 text-ink")}>
                        {i === 0 ? "อันดับ 1" : `#${i + 1}`}
                      </span>
                    </span>
                    <span className="mt-2 line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-ink">{m.name}</span>
                    <span className="line-clamp-1 text-xs text-ink-muted">{m.description}</span>
                    <span className="mt-1.5 flex items-center justify-between">
                      <span className="text-base font-bold text-ink">{baht(m.price)}</span>
                      {!disabled && !mine ? (
                        <span className="grid size-8 place-items-center rounded-full bg-orange-500 shadow-soft">
                          <Plus className="size-[18px] text-ink" strokeWidth={3} aria-hidden />
                        </span>
                      ) : null}
                    </span>
                  </>
                );
                return (
                  <li key={m.id} className="relative w-[156px] shrink-0 snap-start">
                    {disabled ? (
                      <div className="flex h-full flex-col rounded-[24px] bg-white p-2.5 opacity-60 shadow-soft" aria-disabled>
                        {card}
                      </div>
                    ) : (
                      <Link
                        href={`/food/${store.id}/${m.id}${roundId ? `?round=${roundId}` : ""}`}
                        className="press group flex h-full flex-col rounded-[24px] bg-white p-2.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
                      >
                        {card}
                      </Link>
                    )}
                    <FavoriteButton ownerId={store.ownerId} itemId={m.id} name={m.name} className="absolute right-4 top-4 z-10 size-8" />
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
        {shownSections.map((section) => (
          <section key={section} aria-labelledby={`sec-${section}`} className="flex flex-col gap-2">
            <h2 id={`sec-${section}`} className="text-lg font-bold">
              {section}
            </h2>
            <ul className={shop ? "grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" : "flex flex-col divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white shadow-soft"}>
              {menu
                ?.filter((m) => m.section === section && !(m.section === "ขายดี" && bestIds.has(m.id)))
                .map((m) => {
                  const disabled = m.soldOut || !store.isOpen;
                  const gridCard = (
                    <>
                      <span className="relative block aspect-square overflow-hidden rounded-[16px] bg-cream">
                        {m.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าของร้าน
                          <img
                            loading="lazy"
                            decoding="async"
                            src={m.photo}
                            alt=""
                            className={cn("size-full object-cover transition-transform duration-500 group-hover:scale-105", disabled && "grayscale")}
                          />
                        ) : (
                          <span className="grid size-full place-items-center">
                            <Thumb art={m.custom ? undefined : m.art} emoji={m.custom ? "📝" : undefined} tone={store.tone} size="lg" className={disabled ? "grayscale" : undefined} />
                          </span>
                        )}
                        {m.soldOut ? <span className="absolute inset-0 grid place-items-center bg-ink/45 text-sm font-bold text-white">หมด</span> : null}
                        {m.popular && !m.soldOut ? <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">ขายดี</span> : null}
                      </span>
                      <span className="mt-2 line-clamp-2 min-h-10 px-0.5 text-sm font-semibold leading-snug text-ink">{m.name}</span>
                      <span className="line-clamp-1 px-0.5 text-xs text-ink-muted">{m.description}</span>
                      <span className="mt-1 flex items-center justify-between px-0.5">
                        <span className="text-base font-bold text-orange-600">{baht(m.price)}</span>
                        {!disabled && !mine ? (
                          <span className="grid size-8 place-items-center rounded-full bg-ink">
                            <Plus className="size-[18px] text-white" strokeWidth={3} aria-hidden />
                          </span>
                        ) : m.stock !== undefined && !m.soldOut ? (
                          <span className="text-xs text-ink-muted">เหลือ {m.stock}</span>
                        ) : null}
                      </span>
                    </>
                  );
                  const content = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 font-semibold text-ink">
                          {m.name}
                          {m.popular ? (
                            <Badge tone="orange" size="sm">
                              ขายดี
                            </Badge>
                          ) : null}
                        </p>
                        <p className="line-clamp-1 text-sm text-ink-muted">{m.description}</p>
                        <p className="mt-1 font-bold text-ink">
                          {baht(m.price)}
                          {m.soldOut ? (
                            <span className="ml-2 text-sm font-semibold text-red-700">หมด</span>
                          ) : m.stock !== undefined ? (
                            <span className="ml-2 text-sm font-normal text-ink-muted">เหลือ {m.stock}</span>
                          ) : null}
                        </p>
                      </div>
                      <div className="relative shrink-0">
                        <FavoriteButton ownerId={store.ownerId} itemId={m.id} name={m.name} className="absolute -left-2 -top-2 z-10 size-7 [&_svg]:size-3.5" />
                        {m.photo ? (
                          // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่าง
                          <img loading="lazy" decoding="async" src={m.photo} alt="" className={cn("size-20 shrink-0 rounded-2xl object-cover", disabled && "grayscale")} />
                        ) : (
                          <Thumb art={m.custom ? undefined : m.art} emoji={m.custom ? "📝" : undefined} photo={m.photo} tone={store.tone} size="lg" className={disabled ? "grayscale" : undefined} />
                        )}
                        {!disabled && !mine ? (
                          <span className="absolute -bottom-2 -right-2 grid size-9 place-items-center rounded-full border border-line bg-orange-500 shadow-pop-sm">
                            <Plus className="size-5 text-ink" strokeWidth={3} aria-hidden />
                          </span>
                        ) : null}
                      </div>
                    </>
                  );
                  if (shop)
                    return (
                      <li key={m.id} className="relative">
                        {disabled ? (
                          <div className="flex h-full flex-col rounded-[22px] bg-white p-2 opacity-70 shadow-soft" aria-disabled>
                            {gridCard}
                          </div>
                        ) : (
                          <Link
                            href={`/food/${store.id}/${m.id}${roundId ? `?round=${roundId}` : ""}`}
                            className="press group flex h-full flex-col rounded-[22px] bg-white p-2 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
                          >
                            {gridCard}
                          </Link>
                        )}
                        <FavoriteButton ownerId={store.ownerId} itemId={m.id} name={m.name} className="absolute right-3.5 top-3.5 z-10 size-8" />
                      </li>
                    );
                  return (
                    <li key={m.id}>
                      {disabled ? (
                        <div className="flex items-center gap-3 p-4 opacity-60" aria-disabled>
                          {content}
                        </div>
                      ) : (
                        <Link href={`/food/${store.id}/${m.id}${roundId ? `?round=${roundId}` : ""}`} className="flex items-center gap-3 p-4 outline-none hover:bg-cream/60">
                          {content}
                        </Link>
                      )}
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
        <StoreReviews storeId={store.id} />
      </div>
    </>
  );
}

/** รีวิวร้าน (แยกจากรีวิวคนรับงาน) — ลูกค้าให้หลังได้รับของ */
function StoreReviews({ storeId }: { storeId: string }) {
  const { data: reviews } = useQuery(`store-reviews:${storeId}`, () => data.listStoreReviews(storeId));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  if (!reviews?.length) return null;
  return (
    <section aria-labelledby="store-reviews" className="flex flex-col gap-2">
      <h2 id="store-reviews" className="text-lg font-semibold text-ink">
        {`รีวิวร้าน (${reviews.length})`}
      </h2>
      <ul className="flex flex-col gap-2">
        {reviews.slice(0, 5).map((r) => (
          <li key={r.id} className="rounded-2xl bg-white p-3 shadow-soft">
            <div className="flex items-center gap-2 text-sm">
              <b className="text-ink">{r.fromId === me?.id ? "คุณ" : (users?.find((u) => u.id === r.fromId)?.name ?? "ลูกค้า")}</b>
              <RatingStars value={r.rating} />
            </div>
            {r.comment ? (
              <p className="mt-1 text-sm text-ink-soft" translate="no">
                {r.comment}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
