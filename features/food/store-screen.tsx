"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Bike, Clock, DoorOpen, MapPin, Plus, Store as StoreIcon, TriangleAlert, Users } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { baht } from "@/lib/format";
import { TONE_SOFT_BG } from "@/lib/services";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RatingStars } from "@/components/ui/task-bits";
import { artForTitle, ItemArt } from "@/components/ui/item-art";
import { FoodArt, Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { Button } from "@/components/ui/button";
import { CartBar } from "@/features/food/cart-bar";
import { cn } from "@/lib/utils";

export function StoreScreen() {
  const { storeId } = useParams<{ storeId: string }>();
  const roundId = useSearchParams().get("round");
  const { data: store, loading } = useQuery(`store:${storeId}`, () => data.getStore(storeId));
  const { data: menu } = useQuery(`menu:${storeId}`, () => data.listMenu(storeId));

  if (loading && !store) return <PageSkeleton />;
  if (!store)
    return (
      <>
        <TopBar title="ไม่พบร้าน" backHref="/food" />
        <EmptyState goose="error" title="ไม่พบร้านนี้" description="ร้านอาจปิดหรือถูกลบไปแล้ว" action={<Button asChild><Link href="/food">ดูร้านอื่น</Link></Button>} />
      </>
    );

  const sections = Array.from(new Set(menu?.map((m) => m.section) ?? []));

  return (
    <>
      <TopBar title={store.name} subtitle={store.location} backHref="/food" />
      <div className="flex flex-col gap-5 px-4 pb-action">
        <div className={cn("relative grid h-36 place-items-center overflow-hidden rounded-xl border border-line", TONE_SOFT_BG[store.tone])}>
          {artForTitle(store.name) ? <ItemArt kind={artForTitle(store.name)!} className="size-28" /> : <FoodArt kind={store.category} className="size-28" />}
          <ExampleTag className="absolute left-3 top-3" />
          {!store.isOpen ? (
            <span className="absolute inset-0 grid place-items-center bg-ink/55">
              <span className="rounded-full border border-line bg-white px-4 py-1.5 font-bold text-ink">ปิดอยู่ · เปิด {store.openHours}</span>
            </span>
          ) : null}
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-ink-soft">{store.tagline}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <RatingStars value={store.rating} /> ({store.ratingCount})
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden /> {store.etaMin} นาที
            </span>
            <span className="inline-flex items-center gap-1">
              <Bike className="size-4" aria-hidden /> ค่าหิ้ว {baht(store.fee)}
            </span>
            <span className="inline-flex items-center gap-1">
              <DoorOpen className="size-4" aria-hidden /> {store.openHours}
            </span>
          </div>
        </div>

        {store.ownerId ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-grass-100 p-3 text-sm text-ink-soft">
            <p className="flex flex-wrap items-center gap-1.5 font-semibold text-ink">
              <StoreIcon className="size-4" aria-hidden /> ร้านของนักศึกษา มจธ.
              {store.homemade ? <Badge tone="sun" size="sm">ทำเอง</Badge> : null}
              {store.preorder ? <Badge tone="sky" size="sm">รับพรีออเดอร์</Badge> : null}
            </p>
            <p className="flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {store.delivery === "pickup" ? `รับเองที่${store.location.split("รับที่")[1] ?? "จุดนัดรับ"} · ไม่มีค่าส่ง` : "มดมารับที่ร้านแล้วส่งให้คุณ"}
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
            กำลังสั่งรวมรอบ — เมนูที่เลือกจะไปกับมดรอบนี้
          </div>
        ) : null}
        {sections.map((section) => (
          <section key={section} aria-labelledby={`sec-${section}`} className="flex flex-col gap-2">
            <h2 id={`sec-${section}`} className="text-lg font-bold">
              {section}
            </h2>
            <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line bg-white shadow-card">
              {menu
                ?.filter((m) => m.section === section)
                .map((m) => {
                  const disabled = m.soldOut || !store.isOpen;
                  const content = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 font-semibold text-ink">
                          {m.name}
                          {m.popular ? <Badge tone="orange" size="sm">ขายดี</Badge> : null}
                        </p>
                        <p className="line-clamp-1 text-sm text-ink-muted">{m.description}</p>
                        <p className="mt-1 font-bold text-ink">
                          {baht(m.price)}
                          {m.soldOut ? <span className="ml-2 text-sm font-semibold text-red-700">หมด</span> : m.stock !== undefined ? <span className="ml-2 text-sm font-normal text-ink-muted">เหลือ {m.stock}</span> : null}
                        </p>
                      </div>
                      <div className="relative shrink-0">
                        <Thumb art={m.art} title={m.name} tone={store.tone} size="lg" className={disabled ? "grayscale" : undefined} />
                        {!disabled ? (
                          <span className="absolute -bottom-2 -right-2 grid size-9 place-items-center rounded-full border border-line bg-orange-500 shadow-pop-sm">
                            <Plus className="size-5 text-ink" strokeWidth={3} aria-hidden />
                          </span>
                        ) : null}
                      </div>
                    </>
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
      </div>
      <CartBar storeId={store.id} />
    </>
  );
}
