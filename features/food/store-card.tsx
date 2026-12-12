import Link from "next/link";
import { Bike, Clock, MapPin } from "lucide-react";
import type { Store } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { nextOpenLabel } from "@/lib/store-hours";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { RatingStars } from "@/components/ui/task-bits";
import { Thumb } from "@/components/ui/thumb-art";
import { StorefrontArt } from "@/components/ui/storefront-art";
import { FavoriteButton } from "@/features/food/favorite-button";

/** ร้านนักศึกษาแบบ "รับเอง" — ไม่มีคนหิ้ว จึงไม่มีค่าหิ้ว */
export const isPickupShop = (store: Pick<Store, "ownerId" | "delivery">) => Boolean(store.ownerId && store.delivery === "pickup");

/** ชื่อจุดรับของร้านนักศึกษา (location = "ร้านนักศึกษา · รับที่<จุด>") */
export const shopPickupName = (store: Pick<Store, "location">) => store.location.split("รับที่")[1]?.trim() || "จุดนัดรับของร้าน";

/** "08:00–17:00 น." → เปิดอยู่: "ถึง 17:00" · ปิดอยู่: "เปิดวันนี้ 08:00" / "เปิดพรุ่งนี้ 08:00" (บอกให้ชัดว่าเปิดวันไหน · D-126) */
export function hoursHint(store: Pick<Store, "openHours" | "isOpen">) {
  const m = /(\d{1,2}[:.]\d{2})\s*[–-]\s*(\d{1,2}[:.]\d{2})/.exec(store.openHours ?? "");
  if (!m) return store.openHours ?? "";
  return store.isOpen ? `ถึง ${m[2]}` : (nextOpenLabel(store.openHours) ?? `เปิด ${m[1]}`);
}

/** การ์ดร้าน (ใช้ในหน้าแรกและหน้ารายการร้าน) */
export function StoreCard({ store, variant = "row" }: { store: Store; variant?: "row" | "tile" }) {
  if (variant === "tile") {
    return (
      <Link
        href={`/food/${store.id}`}
        className={`press group relative flex h-full flex-col overflow-hidden rounded-[22px] bg-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 ${store.isOpen ? "" : "opacity-75"}`}
      >
        <span aria-hidden className={`relative block overflow-hidden ${store.logo ? "aspect-square" : "aspect-[4/3]"}`}>
          {store.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- โลโก้ร้านที่ร้านให้มา (public/brand/stores)
            <img loading="lazy" decoding="async" src={store.logo} alt="" className="size-full object-cover" />
          ) : store.photo && store.canteen === "campus" ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปปกร้านที่ทีมส่งมา
            <img loading="lazy" decoding="async" src={store.photo} alt="" className="size-full object-cover" />
          ) : store.canteen ? (
            <StorefrontArt name={store.name} tone={store.tone} category={store.category} emoji={store.counterEmoji} className="size-full" />
          ) : (
            <Thumb art={store.category} photo={store.photo} tone={store.tone} size="lg" className="size-full rounded-none border-0" />
          )}
          <span className="absolute bottom-0 left-0 rounded-tr-2xl bg-orange-500 px-3 py-1 text-xs font-semibold text-white">
            {store.isOpen ? (isPickupShop(store) ? "รับเอง" : store.ownerId && store.delivery === "both" ? "รับเอง · ส่งได้" : `ค่าหิ้ว ${baht(store.fee)}`) : "ปิดอยู่"}
          </span>
        </span>
        <span className="flex flex-1 flex-col gap-1 p-3">
          <span className="line-clamp-2 min-h-10 text-[15px] font-semibold leading-snug text-ink">{store.name}</span>
          {/* ขายอะไร (แทน "ร้านในมอ" ที่เหมือนกันทุกการ์ด) */}
          {store.tagline ? <span className="truncate text-sm text-ink-soft">{store.tagline}</span> : null}
          <span className="flex items-center justify-between gap-2 text-sm text-ink-muted">
            {store.ratingCount ? <RatingStars value={store.rating} /> : <span className="truncate">{store.canteen ? `~${store.etaMin} นาที` : "ร้านใหม่"}</span>}
            <span className="inline-flex shrink-0 items-center gap-1">
              <Clock className="size-4" aria-hidden />
              {hoursHint(store)}
            </span>
          </span>
        </span>
        <FavoriteButton ownerId={store.ownerId} storeId={store.id} name={store.name} className="absolute right-2 top-2" />
      </Link>
    );
  }
  return (
    <Card asChild interactive className={store.isOpen ? undefined : "opacity-75"}>
      <Link href={`/food/${store.id}`} className="flex items-center gap-3 p-3">
        {store.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- โลโก้ร้านที่ร้านให้มา
          <img loading="lazy" decoding="async" src={store.logo} alt="" className="size-20 shrink-0 rounded-xl border border-line object-cover" />
        ) : store.photo && store.canteen === "campus" ? (
          // eslint-disable-next-line @next/next/no-img-element -- รูปปกร้านที่ทีมส่งมา
          <img loading="lazy" decoding="async" src={store.photo} alt="" className="size-20 shrink-0 rounded-lg border border-line object-cover" />
        ) : store.canteen ? (
          // ร้านในโรงอาหาร/ในมอ: ภาพหน้าร้าน ไม่ใช่รูปอาหาร (D-090)
          <span aria-hidden className="size-20 shrink-0 overflow-hidden rounded-lg border border-line">
            <StorefrontArt name={store.name} tone={store.tone} category={store.category} emoji={store.counterEmoji} className="size-full" />
          </span>
        ) : (
          <Thumb art={store.category} photo={store.photo} tone={store.tone} size="lg" />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-bold text-ink">{store.name}</p>
            {!store.isOpen ? (
              <Badge tone="neutral" size="sm">
                ปิดอยู่
              </Badge>
            ) : null}
          </div>
          <p className="truncate text-sm text-ink-muted">{store.tagline}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
            {store.ratingCount ? <RatingStars value={store.rating} /> : store.canteen ? null : <span>ร้านใหม่</span>}
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden />
              {store.etaMin} นาที
            </span>
            {isPickupShop(store) ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden />
                รับเองที่ {shopPickupName(store)}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Bike className="size-4" aria-hidden />
                ค่าหิ้วแนะนำ {baht(store.fee)}
              </span>
            )}
          </div>
        </div>
        <FavoriteButton ownerId={store.ownerId} storeId={store.id} name={store.name} className="self-start bg-cream" />
      </Link>
    </Card>
  );
}
