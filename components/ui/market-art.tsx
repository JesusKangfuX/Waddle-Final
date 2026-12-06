import type { ListingCategory, StoreCategory } from "@/lib/data/types";
import { artForTitle, ItemArt } from "@/components/ui/item-art";
import { FoodArt } from "@/components/ui/thumb-art";
import { cn } from "@/lib/utils";

/**
 * ภาพหมวดสินค้าลายเส้น ink (ชุดเดียวกับ FoodArt) — viewBox 64
 * ของกิน/ขนม/เครื่องดื่มใช้ FoodArt, หมวดอื่นวาดในไฟล์นี้
 */
export function CategoryArt({ kind, className }: { kind: ListingCategory; className?: string }) {
  if (kind === "food") return <FoodArt kind="rice" className={className} />;
  if (kind === "snack") return <FoodArt kind="dessert" className={className} />;
  if (kind === "drink") return <FoodArt kind="drink" className={className} />;
  const s = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      {kind === "sticker" && (
        <g>
          <circle cx="31" cy="31" r="22" fill="var(--color-pink-400)" {...s} />
          <circle cx="24" cy="28" r="2.6" fill="var(--color-ink)" />
          <circle cx="38" cy="28" r="2.6" fill="var(--color-ink)" />
          <path d="M24 36 q7 7 14 0" fill="none" {...s} />
          <circle cx="19" cy="34" r="2.5" fill="var(--color-white)" opacity="0.7" />
          <path d="M41 51 q11 -2 12 -12 q-7 -2 -10 2 q-3 4 -2 10 Z" fill="var(--color-white)" {...s} />
        </g>
      )}
      {kind === "stationery" && (
        <g>
          <rect x="30" y="8" width="14" height="46" rx="3" transform="rotate(28 37 31)" fill="var(--color-grape-100)" {...s} />
          <path d="M33 14 v6 M36 13 v4 M39 12 v6" transform="rotate(28 37 31)" {...s} strokeWidth={2} />
          <path d="M12 48 L34 18 l7 5 L19 53 Z" fill="var(--color-sun-400)" {...s} />
          <path d="M12 48 L9 58 L19 53 Z" fill="var(--color-orange-100)" {...s} />
          <path d="M10.5 54 L9 58 L13 56 Z" fill="var(--color-ink)" />
          <path d="M34 18 l3 -4 7 5 -3 4 Z" fill="var(--color-pink-400)" {...s} />
        </g>
      )}
      {kind === "craft" && (
        <g>
          {/* ไหมพรม + เข็มถักสองเล่มเสียบด้านบน + เส้นด้ายหาง */}
          <path d="M30 16 L46 4 M36 18 L54 10" {...s} strokeWidth={3} />
          <circle cx="46" cy="4" r="2.6" fill="var(--color-sun-400)" {...s} strokeWidth={2} />
          <circle cx="54" cy="10" r="2.6" fill="var(--color-sun-400)" {...s} strokeWidth={2} />
          <path d="M44 48 q8 8 16 4" fill="none" stroke="var(--color-pink-600)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="28" cy="38" r="20" fill="var(--color-pink-400)" {...s} />
          <path d="M12 32 q16 -6 32 2 M10 40 q18 -6 36 2 M13 48 q15 -5 30 1" fill="none" stroke="var(--color-pink-600)" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M20 21 q-6 8 -4 17" fill="none" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
        </g>
      )}
      {kind === "dorm" && (
        <g>
          <path d="M24 14 q8 -10 16 0" fill="none" {...s} strokeWidth={3} />
          <rect x="13" y="14" width="38" height="42" rx="12" fill="var(--color-mint-400)" {...s} />
          <rect x="20" y="36" width="24" height="14" rx="5" fill="var(--color-mint-100)" {...s} />
          <path d="M20 42 h24" {...s} strokeWidth={2} />
          <path d="M22 24 h20" stroke="var(--color-white)" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
      {kind === "book" && (
        <g>
          <path d="M32 16 C24 11 14 11 8 14 V52 C14 49 24 49 32 54 Z" fill="var(--color-white)" {...s} />
          <path d="M32 16 C40 11 50 11 56 14 V52 C50 49 40 49 32 54 Z" fill="var(--color-sky-100)" {...s} />
          <path d="M14 22 q8 -2 13 1 M14 30 q8 -2 13 1 M38 23 q5 -3 12 -1 M38 31 q5 -3 12 -1" fill="none" stroke="var(--color-sky-500)" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {kind === "electronics" && (
        <g>
          <rect x="12" y="12" width="40" height="28" rx="4" fill="var(--color-grape-100)" {...s} />
          <path d="M20 22 h14 M20 29 h22" stroke="var(--color-grape-700)" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M6 46 h52 l-4 8 H10 Z" fill="var(--color-white)" {...s} />
          <path d="M26 50 h12" {...s} strokeWidth={2} />
        </g>
      )}
      {kind === "fashion" && (
        <g>
          <path d="M22 10 L8 18 l5 11 6 -3 V56 h26 V26 l6 3 5 -11 -14 -8 q-4 6 -10 6 q-6 0 -10 -6 Z" fill="var(--color-pink-400)" {...s} />
          <path d="M22 10 q10 10 20 0" fill="none" {...s} />
          <circle cx="32" cy="36" r="5" fill="var(--color-white)" {...s} strokeWidth={2} />
        </g>
      )}
      {kind === "sport" && (
        <g>
          <circle cx="32" cy="32" r="22" fill="var(--color-orange-500)" {...s} />
          <path d="M10 32 h44 M32 10 v44" {...s} strokeWidth={2.2} />
          <path d="M16 16 q10 16 0 32 M48 16 q-10 16 0 32" fill="none" {...s} strokeWidth={2.2} />
        </g>
      )}
      {kind === "other" && (
        <g>
          <rect x="10" y="26" width="44" height="30" rx="4" fill="var(--color-sky-300)" {...s} />
          <rect x="7" y="18" width="50" height="10" rx="3" fill="var(--color-sky-100)" {...s} />
          <path d="M32 18 V56" stroke="var(--color-red-600)" strokeWidth="5" />
          <path d="M32 18 V56" fill="none" {...s} strokeWidth={1.5} />
          <path d="M32 18 c-8 -12 -18 -4 -10 0 Z M32 18 c8 -12 18 -4 10 0 Z" fill="var(--color-red-600)" {...s} />
        </g>
      )}
    </svg>
  );
}

/** ภาพสินค้า: ชื่อตรงกับภาพเฉพาะชิ้น → ใช้ภาพนั้น · ไม่งั้นใช้ภาพอาหาร (ถ้ามี) หรือภาพหมวด */
export function ProductArt({ art, category, title, className }: { art?: StoreCategory; category: ListingCategory; title?: string; className?: string }) {
  const item = title ? artForTitle(title) : undefined;
  if (item) return <ItemArt kind={item} className={className} />;
  return art ? <FoodArt kind={art} className={className} /> : <CategoryArt kind={category} className={className} />;
}
