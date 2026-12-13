"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId } from "react";
import { Store, User } from "lucide-react";
import type { MarketItem, UserSummary } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { marketCategoryOf } from "@/lib/market";
import { ProductArt } from "@/components/ui/market-art";
import { FavoriteButton } from "@/features/food/favorite-button";
import { cn } from "@/lib/utils";

/** ขายเกินนี้แล้วไม่ขึ้นป้าย "ร้านใหม่" (ยังอยู่ในตัวกรอง "ร้านมือใหม่" ตามอายุบัญชีเหมือนเดิม) */
const NEW_BADGE_MAX_SOLD = 30;

const sellerLabel = (item: MarketItem, seller?: UserSummary) => item.shopName ?? (seller ? `ขายโดย ${seller.name}` : "นักศึกษา มจธ.");

/**
 * แถว "ขายโดย X" กดไปโปรไฟล์ผู้ขาย — การ์ดทั้งใบเป็นลิงก์อยู่แล้ว จึงใช้ปุ่มแทน <a> ซ้อน <a>
 * (ห้ามปล่อยให้คลิกลอยขึ้นไปเปิดหน้าสินค้า) · กด Enter/Space ได้เหมือนปุ่มทั่วไป
 */
function SellerLink({ item, seller, className, children }: { item: MarketItem; seller?: UserSummary; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const name = seller?.name ?? item.shopName ?? "ผู้ขาย";
  return (
    <button
      type="button"
      aria-label={`ดูโปรไฟล์ ${name}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        router.push(`/users/${item.sellerId}`);
      }}
      className={cn("relative z-[1] min-w-0 max-w-full self-start rounded-md text-left outline-none after:absolute after:-inset-y-2 after:-inset-x-1 after:content-[''] hover:underline focus-visible:ring-2 focus-visible:ring-orange-500/50", className)}
    >
      {children}
    </button>
  );
}

function StatusTag({ item }: { item: MarketItem }) {
  if (item.status === "soldout") return <span className="absolute bottom-2 left-2 rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-white">หมดแล้ว</span>;
  return null;
}

/**
 * การ์ด Popular Now (แบบแอปสั่งอาหาร): พื้นขาว เงานุ่ม ภาพลอยเด่นขึ้นจากขอบบน
 * ขนาด/ความจางของแต่ละใบตั้งจากแถบเลื่อน (ค่อย ๆ ขยายตามระยะถึงกลางจอ)
 */
/** ไอคอนไฟไล่สี (ขายแล้ว) */
function FireIcon() {
  // P-17: id ของ gradient ไม่ซ้ำกันต่อไอคอน (เดิมทุกใบใช้ "fire-out" / "fire-in" ซ้ำทั้งหน้า)
  const uid = useId().replace(/:/g, "");
  const out = `fire-out-${uid}`;
  const inner = `fire-in-${uid}`;
  return (
    <svg viewBox="0 0 24 24" className="size-4 drop-shadow-[0_1px_2px_rgb(234_88_12/0.35)]" aria-hidden>
      <defs>
        <linearGradient id={out} x1="12" y1="2" x2="12" y2="23" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF9A1F" />
          <stop offset="1" stopColor="#E5322D" />
        </linearGradient>
        <linearGradient id={inner} x1="12" y1="11" x2="12" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFE066" />
          <stop offset="1" stopColor="#FFA928" />
        </linearGradient>
      </defs>
      <path d="M12.6 2.2c.5 3-1 4.7-2.6 6.4C8.3 10.4 6 12.4 6 15.8 6 19.5 8.7 22 12 22s6-2.5 6-6.2c0-2.3-1-4-2.2-5.4-.2 1.2-.8 2-1.7 2.4.6-3.4-.1-7.9-1.5-10.6Z" fill={`url(#${out})`} />
      <path d="M12 22c-2 0-3.5-1.5-3.5-3.5 0-2 1.5-3 2.6-4.4.4-.5.7-1.1.8-1.8 1.7 1.3 3.6 3.3 3.6 6.2 0 2-1.5 3.5-3.5 3.5Z" fill={`url(#${inner})`} />
    </svg>
  );
}

export function PopularCard({ item, rank, seller, clone = false }: { item: MarketItem; rank: number; seller?: UserSummary; clone?: boolean }) {
  const cat = marketCategoryOf(item.category);
  return (
    <Link
      href={item.href}
      aria-hidden={clone || undefined}
      inert={clone || undefined}
      tabIndex={clone ? -1 : undefined}
      className="group relative flex w-[168px] shrink-0 snap-center flex-col items-center rounded-[28px] bg-white px-3 pb-4 text-center shadow-soft outline-none transition-[scale,opacity] duration-150 ease-out will-change-[scale] focus-visible:ring-4 focus-visible:ring-orange-500/40"
    >
      <span aria-hidden className={cn("absolute inset-x-5 top-3 h-20 rounded-full opacity-80 blur-[2px]", cat.bg)} />
      <span className="relative -mt-8 grid size-[120px] place-items-center">
        <ProductArt
          photo={item.photo}
          category={item.category}
          className={cn(
            "transition-transform duration-700 ease-out group-hover:scale-[1.04]",
            item.photo
              ? "size-[116px] rounded-full shadow-[0_14px_22px_-10px_rgb(31_42_74/0.45)] ring-4 ring-white"
              : "size-[100px] drop-shadow-[0_12px_10px_rgb(31_42_74/0.16)] group-hover:-rotate-3",
          )}
        />
      </span>
      <span aria-hidden className="absolute left-3 top-3 rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-ink">
        #{rank}
      </span>
      <StatusTag item={item} />
      <span className="relative mt-1 line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-ink" translate="no">
        {item.title}
      </span>
      <SellerLink item={item} seller={seller} className="w-full truncate text-center text-xs text-ink-muted">
        {sellerLabel(item, seller)}
      </SellerLink>
      <span className="relative mt-2 text-lg font-bold text-ink">{baht(item.price)}</span>
      <span className="relative inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted">
        <FireIcon />
        ขายแล้ว {item.soldCount}
      </span>
    </Link>
  );
}

/** การ์ดสินค้าแบบตาราง (New Product / ดูทั้งหมด) */
export function ProductCard({
  item,
  seller,
  highlightNew = true,
  compact = false,
  hideSeller = false,
}: {
  item: MarketItem;
  seller?: UserSummary;
  highlightNew?: boolean;
  compact?: boolean;
  /** อยู่ในหน้าร้าน/โปรไฟล์ของผู้ขายเองแล้ว → ไม่ต้องเขียน "ขายโดย X" ซ้ำทุกการ์ด (B-51) */
  hideSeller?: boolean;
}) {
  const cat = marketCategoryOf(item.category);
  if (compact) {
    return (
      <Link
        href={item.href}
        className={cn(
          "press group relative flex items-center gap-3 rounded-[20px] bg-white p-2 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40",
          item.status === "soldout" && "[&_img]:opacity-60",
        )}
      >
        <span className={cn("relative grid size-[78px] shrink-0 place-items-center overflow-hidden rounded-[14px]", cat.bg)}>
          <ProductArt photo={item.photo} category={item.category} className={cn(item.photo ? "absolute inset-0 size-full rounded-none" : "size-11")} />
          <StatusTag item={item} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 py-0.5">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink" translate="no">
            {item.title}
          </span>
          {hideSeller ? null : (
            <SellerLink item={item} seller={seller} className="flex items-center gap-1 truncate text-xs text-ink-muted">
              <Store className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{sellerLabel(item, seller)}</span>
            </SellerLink>
          )}
          <span className="flex items-center gap-3">
            <span className="text-base font-bold text-ink">{baht(item.price)}</span>
            {item.soldCount ? (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted">
                <FireIcon />
                {item.soldCount}
              </span>
            ) : null}
          </span>
        </span>
        <FavoriteButton itemId={item.id} name={item.title} ownerId={item.sellerId} className="size-7 shrink-0 [&_svg]:size-3.5" />
        <span className="sr-only">{cat.label}</span>
      </Link>
    );
  }
  return (
    <Link
      href={item.href}
      className={cn(
        "press group relative flex h-full flex-col bg-white shadow-soft",
        compact ? "rounded-[22px] p-2" : "rounded-[26px] p-2.5",
        " outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40",
        item.status === "soldout" && "[&_img]:opacity-60",
      )}
    >
      <span className={cn("relative grid place-items-center overflow-hidden", compact ? "aspect-square rounded-[16px]" : "aspect-square rounded-[20px]", cat.bg)}>
        <ProductArt
          photo={item.photo}
          category={item.category}
          className={cn("transition-transform duration-700 ease-out group-hover:scale-[1.05]", item.photo ? "absolute inset-0 size-full rounded-none" : compact ? "size-16" : "size-20")}
        />
        {/* ป้าย "ร้านใหม่" เฉพาะร้านที่ยังขายได้ไม่มาก — เดิมร้านขายแล้ว 142 ชิ้นก็ขึ้น "ร้านใหม่" เพราะดูแค่อายุบัญชีผู้ขาย (D-125) */}
        {highlightNew && item.newSeller && item.soldCount < NEW_BADGE_MAX_SOLD ? (
          <span className="absolute left-2 top-2 rounded-full bg-sky-700 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-soft">ร้านใหม่</span>
        ) : null}
        <FavoriteButton itemId={item.id} name={item.title} ownerId={item.sellerId} className={cn("absolute right-2 top-2", compact ? "size-7 [&_svg]:size-3.5" : "size-9")} />
        <StatusTag item={item} />
      </span>
      <span className={cn("flex flex-1 flex-col gap-0.5 px-1", compact ? "pt-2" : "pt-2.5")}>
        <span className={cn("line-clamp-2 font-semibold leading-snug text-ink", compact ? "min-h-9 text-sm" : "min-h-10 text-[15px]")}>{item.title}</span>
        <SellerLink item={item} seller={seller} className={cn("flex items-center gap-1 truncate text-ink-muted", compact ? "text-[11px]" : "text-xs")}>
          <Store className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{sellerLabel(item, seller)}</span>
        </SellerLink>
        <span className={cn("mt-auto flex items-center justify-between", compact ? "pt-1" : "pt-2")}>
          <span className={cn("font-bold text-ink", compact ? "text-base" : "text-lg")}>{baht(item.price)}</span>
          {item.soldCount ? (
            // เดิมเป็นไฟ + ตัวเลขเฉย ๆ ผู้ใช้ไม่รู้ว่าคืออะไร → เขียนบอกว่าขายไปแล้วกี่ชิ้น
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted">
              <FireIcon />
              ขายแล้ว {item.soldCount}
            </span>
          ) : null}
        </span>
      </span>
      <span className="sr-only">{cat.label}</span>
    </Link>
  );
}

/** การ์ดสินค้าแบบเล็ก (แถบเลื่อนบนหน้าแรก): รูปจัตุรัส ชื่อ 2 บรรทัด ราคา + ยอดขาย */
export function CompactProductCard({ item, seller }: { item: MarketItem; seller?: UserSummary }) {
  const cat = marketCategoryOf(item.category);
  return (
    <Link
      href={item.href}
      className={cn(
        "press group relative flex w-[164px] shrink-0 snap-start flex-col rounded-[20px] bg-white p-2 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40",
        item.status === "soldout" && "[&_img]:opacity-60",
      )}
    >
      <span className={cn("relative grid aspect-square place-items-center overflow-hidden rounded-[14px]", cat.bg)}>
        <ProductArt photo={item.photo} category={item.category} className={cn(item.photo ? "absolute inset-0 size-full rounded-none" : "size-16")} />
        <FavoriteButton itemId={item.id} name={item.title} ownerId={item.sellerId} className="absolute right-1.5 top-1.5 size-7 [&_svg]:size-3.5" />
        <StatusTag item={item} />
      </span>
      <span className="mt-2 line-clamp-2 min-h-[2.6rem] px-0.5 text-sm font-semibold leading-snug text-ink">{item.title}</span>
      <SellerLink item={item} seller={seller} className="mt-0.5 flex items-center gap-1 px-0.5 text-xs text-ink-muted">
        <User className="size-3 shrink-0" aria-hidden />
        <span className="truncate">{seller?.name ?? item.shopName ?? "นักศึกษา มจธ."}</span>
      </SellerLink>
      <span className="mt-1 flex items-center justify-between px-0.5">
        <span className="text-base font-bold text-ink">{baht(item.price)}</span>
        {item.soldCount ? (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted">
            <FireIcon />
            {item.soldCount}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
