import Link from "next/link";
import { Flame, Plus } from "lucide-react";
import type { MarketItem, UserSummary } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { marketCategoryOf } from "@/lib/market";
import { ProductArt } from "@/components/ui/market-art";
import { cn } from "@/lib/utils";

const sellerLabel = (item: MarketItem, seller?: UserSummary) => item.shopName ?? (seller ? `ร้านของ ${seller.name}` : "นักศึกษา มจธ.");

function StatusTag({ item }: { item: MarketItem }) {
  if (item.status === "soldout") return <span className="absolute right-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white">หมดแล้ว</span>;
  if (item.status === "reserved") return <span className="absolute right-2 top-2 rounded-full bg-sun-300 px-2 py-0.5 text-[11px] font-semibold text-ink">ติดจอง</span>;
  return null;
}

/**
 * การ์ด "ขายดีตอนนี้" (แบบแอปสั่งอาหาร): พื้นขาว เงานุ่ม ภาพลอยเด่นขึ้นจากขอบบน
 * ขนาด/ความจางของแต่ละใบตั้งจากแถบเลื่อน (ค่อย ๆ ขยายตามระยะถึงกลางจอ)
 */
export function PopularCard({ item, rank, seller }: { item: MarketItem; rank: number; seller?: UserSummary }) {
  const cat = marketCategoryOf(item.category);
  return (
    <Link
      href={item.href}
      className="group relative flex w-[168px] shrink-0 snap-center flex-col items-center rounded-[28px] bg-white px-3 pb-4 text-center shadow-soft outline-none transition-[scale,opacity] duration-150 ease-out will-change-[scale] focus-visible:ring-4 focus-visible:ring-orange-500/40"
    >
      <span aria-hidden className={cn("absolute inset-x-5 top-3 h-20 rounded-full opacity-80 blur-[2px]", cat.bg)} />
      <span className="relative -mt-8 grid size-[120px] place-items-center">
        <ProductArt
          art={item.art}
          category={item.category}
          title={item.title}
          className="size-[108px] drop-shadow-[0_12px_10px_rgb(31_42_74/0.16)] transition-transform duration-700 ease-out group-hover:-rotate-3 group-hover:scale-[1.04]"
        />
      </span>
      <span aria-hidden className="absolute left-3 top-3 rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-ink">
        #{rank}
      </span>
      <StatusTag item={item} />
      <span className="relative mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-ink">{item.title}</span>
      <span className="relative w-full truncate text-xs text-ink-muted">{sellerLabel(item, seller)}</span>
      <span className="relative mt-2 text-lg font-bold text-ink">{baht(item.price)}</span>
      <span className="relative inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted">
        <Flame className="size-3.5 fill-orange-500 text-orange-600" aria-hidden />
        ขายแล้ว {item.soldCount}
      </span>
    </Link>
  );
}

/** การ์ดสินค้าแบบตาราง (ของใหม่ / ดูทั้งหมด) */
export function ProductCard({ item, seller, highlightNew = true }: { item: MarketItem; seller?: UserSummary; highlightNew?: boolean }) {
  const cat = marketCategoryOf(item.category);
  return (
    <Link
      href={item.href}
      className={cn(
        "press group relative flex h-full flex-col rounded-[24px] bg-white p-2.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40",
        item.status === "soldout" && "opacity-75",
      )}
    >
      <span className={cn("relative grid aspect-[4/3] place-items-center rounded-[18px]", cat.bg)}>
        <ProductArt art={item.art} category={item.category} title={item.title} className="size-20 transition-transform duration-700 ease-out group-hover:scale-[1.05]" />
        {highlightNew && item.newSeller ? (
          <span className="absolute left-2 top-2 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-orange-700">ร้านใหม่</span>
        ) : null}
        <StatusTag item={item} />
      </span>
      <span className="flex flex-1 flex-col gap-0.5 px-1 pt-2">
        <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{item.title}</span>
        <span className="truncate text-xs text-ink-muted">{sellerLabel(item, seller)}</span>
        <span className="mt-auto flex items-center justify-between pt-1.5">
          <span className="text-base font-bold text-ink">{baht(item.price)}</span>
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-orange-500 text-ink transition-transform duration-500 ease-out group-hover:rotate-90">
            <Plus className="size-4" strokeWidth={2.8} />
          </span>
        </span>
      </span>
      <span className="sr-only">
        {cat.label}
        {item.soldCount ? ` · ขายแล้ว ${item.soldCount}` : ""}
      </span>
    </Link>
  );
}
