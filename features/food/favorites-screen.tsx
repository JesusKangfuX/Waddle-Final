"use client";

import Link from "next/link";
import { data, useQuery } from "@/lib/data";
import { baht } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ProductCard } from "@/features/market/market-cards";
import { ListSkeleton } from "@/components/ui/skeleton";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { FavoriteButton } from "@/features/food/favorite-button";
import { StoreCard } from "@/features/food/store-card";

/** ที่ชื่นชอบ (หัวใจมุมบนขวาของหน้าแรก) — ร้านและเมนูที่กดหัวใจไว้ ไว้กดสั่งซ้ำได้เร็ว ๆ */
export function FavoritesScreen() {
  const { data: ids, loading } = useQuery("favorites", () => data.getFavoriteStoreIds());
  const { data: stores } = useQuery("stores:all", () => data.listStores("all"));
  const { data: menu } = useQuery("favorites-menu", () => data.listFavoriteMenu());
  const { data: favIds } = useQuery("favorites-items", () => data.getFavoriteItemIds());
  const { data: market } = useQuery("market:fav-all", () => data.listMarketItems({ category: "all", sort: "popular" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const menuIds = new Set((menu ?? []).map((m) => m.id));
  const goods = (market ?? []).filter((i) => favIds?.includes(i.id) && !menuIds.has(i.id));
  const mine = (ids ?? []).map((id) => stores?.find((s) => s.id === id)).filter((s) => Boolean(s));
  const empty = !loading && !mine.length && !menu?.length && !goods.length;
  return (
    <>
      <TopBar title="ที่ชื่นชอบ" subtitle="ร้านและเมนูที่คุณกดหัวใจไว้" backHref="/" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        {loading && !ids ? <ListSkeleton rows={3} /> : null}
        {menu?.length ? (
          <section aria-labelledby="fav-menu" className="flex flex-col gap-2">
            <h2 id="fav-menu" className="text-lg font-semibold text-ink">
              เมนูที่ชอบ
            </h2>
            <ul className="flex flex-col gap-2">
              {menu.map((m) => (
                <li key={m.id} className="relative">
                  <Link href={`/food/${m.storeId}/${m.id}`} className="press flex items-center gap-3 rounded-2xl bg-white p-3 pr-14 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                    <Thumb art={m.art} photo={m.photo} size="md" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-ink">{m.name}</span>
                      <span className="block truncate text-sm text-ink-muted">{m.storeName}</span>
                      <span className="block font-bold text-ink">{m.custom ? "ตามงบที่เลือก" : baht(m.price)}</span>
                    </span>
                  </Link>
                  <FavoriteButton itemId={m.id} name={m.name} className="absolute right-3 top-1/2 -translate-y-1/2 bg-cream" />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        {goods.length ? (
          <section aria-labelledby="fav-goods" className="flex flex-col gap-2">
            <h2 id="fav-goods" className="text-lg font-semibold text-ink">
              สินค้าในตลาด
            </h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {goods.map((i) => (
                <ProductCard key={i.id} item={i} seller={users?.find((u) => u.id === i.sellerId)} />
              ))}
            </div>
          </section>
        ) : null}
        {mine.length ? (
          <section aria-labelledby="fav-stores" className="flex flex-col gap-2">
            <h2 id="fav-stores" className="text-lg font-semibold text-ink">
              ร้านที่ชอบ
            </h2>
            {mine.map((s) => (s ? <StoreCard key={s.id} store={s} /> : null))}
          </section>
        ) : null}
        {empty ? (
          <EmptyState
            goose="empty"
            title="ยังไม่มีที่ชื่นชอบ"
            description="กดรูปหัวใจที่ร้านหรือเมนูอาหาร แล้วจะมาอยู่ที่นี่ ไว้สั่งซ้ำได้เร็ว ๆ"
            action={
              <Button asChild>
                <Link href="/food">ดูร้านอาหาร</Link>
              </Button>
            }
          />
        ) : null}
      </div>
    </>
  );
}
