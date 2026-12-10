import type { ListingCategory, ProductPic, StoreCategory } from "@/lib/data/types";
import { marketCategoryOf } from "@/lib/market";
import { cn } from "@/lib/utils";
import { emoji3d } from "@/lib/emoji3d";

/**
 * ภาพวัตถุ 3D ขยายตามขนาดกล่อง (ใช้ className กำหนดขนาดเหมือนไอคอน)
 * มีในชุด Fluent 3D (public/emoji3d) = ใช้ภาพนั้น ทุกอุปกรณ์เห็นเหมือนกัน (D-061) · ไม่มี = อีโมจิของระบบวาดใน SVG
 */
export function EmojiArt({ emoji, className }: { emoji: string; className?: string }) {
  const src = emoji3d(emoji);
  if (src)
    // eslint-disable-next-line @next/next/no-img-element -- ไอคอนเล็ก 128px ใน public/emoji3d
    return <img src={src} alt="" aria-hidden draggable={false} loading="lazy" decoding="async" className={cn("block object-contain", className)} />;
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      <text x="32" y="34" fontSize="48" textAnchor="middle" dominantBaseline="middle">
        {emoji}
      </text>
    </svg>
  );
}

/** ไอคอนหมวดสินค้า = อีโมจิของหมวด (lib/market.ts) */
export function CategoryArt({ kind, className }: { kind: ListingCategory; className?: string }) {
  return <EmojiArt emoji={marketCategoryOf(kind).emoji} className={className} />;
}

/** ภาพสินค้าเฉพาะชิ้น ลายเส้น ink ชุดเดียวกัน — viewBox 64 */
export function PicArt({ pic, className }: { pic: ProductPic; className?: string }) {
  const s = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      {pic === "cookie" && (
        <g>
          <circle cx="32" cy="33" r="22" fill="var(--color-sun-400)" {...s} />
          <path d="M16 26 q4 -9 13 -11" fill="none" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
          {[
            [24, 27],
            [38, 24],
            [43, 37],
            [29, 41],
            [35, 33],
            [22, 38],
          ].map(([x, y]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="3.2" ry="2.8" fill="var(--color-orange-700)" />
          ))}
        </g>
      )}
      {pic === "butter-cookie" && (
        <g>
          <path d="M32 9 l6 5 8 -1 2 8 7 4 -3 7 3 7 -7 4 -2 8 -8 -1 -6 5 -6 -5 -8 1 -2 -8 -7 -4 3 -7 -3 -7 7 -4 2 -8 8 1 Z" fill="var(--color-sun-300)" {...s} />
          <circle cx="32" cy="32" r="8" fill="var(--color-orange-100)" {...s} strokeWidth={2} />
          <circle cx="32" cy="32" r="2.2" fill="var(--color-orange-700)" />
        </g>
      )}
      {pic === "brownie" && (
        <g>
          <path d="M8 30 L32 18 L56 30 V44 L32 56 L8 44 Z" fill="var(--color-orange-700)" {...s} />
          <path d="M8 30 L32 42 L56 30 M32 42 V56" fill="none" {...s} />
          <path d="M8 30 L32 18 L56 30 L32 42 Z" fill="#7a3f12" {...s} />
          <path d="M22 29 l5 -2 M34 26 l6 2 M30 33 l5 2" stroke="var(--color-sun-300)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {pic === "toast" && (
        <g>
          <path d="M14 26 C8 22 12 10 22 12 C26 6 38 6 42 12 C52 10 56 22 50 26 V52 a4 4 0 0 1 -4 4 H18 a4 4 0 0 1 -4 -4 Z" fill="var(--color-sun-300)" {...s} />
          <path d="M22 28 C19 25 22 20 27 21 C30 17 34 17 37 21 C42 20 45 25 42 28 V46 H22 Z" fill="var(--color-orange-100)" {...s} strokeWidth={2} />
          <path d="M28 34 h8 M27 40 h10" stroke="var(--color-orange-500)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
      )}
      {pic === "sandwich" && (
        <g>
          <path d="M6 46 L34 16 L58 46 Z" fill="var(--color-sun-300)" {...s} />
          <path d="M6 46 h52 v6 a3 3 0 0 1 -3 3 H9 a3 3 0 0 1 -3 -3 Z" fill="var(--color-orange-100)" {...s} />
          <path d="M8 46 q5 -5 9 0 t9 0 t9 0 t9 0 t9 0" fill="var(--color-grass-500)" {...s} strokeWidth={2} />
          <path d="M22 40 h22" stroke="var(--color-red-600)" strokeWidth="4" strokeLinecap="round" />
          <circle cx="33" cy="28" r="2" fill="var(--color-orange-700)" />
        </g>
      )}
      {pic === "blue-drink" && (
        <g>
          <path d="M40 4 L35 20" {...s} strokeWidth={4} />
          <path d="M40 4 L35 20" stroke="var(--color-pink-400)" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 18 h28 l-4 38 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="var(--color-grape-100)" {...s} />
          <path d="M19.4 30 h25.2 l-2.6 26 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="var(--color-grape-400)" />
          <path d="M18 18 h28 l-4 38 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="none" {...s} />
          <rect x="15" y="14" width="34" height="6" rx="3" fill="var(--color-white)" {...s} />
          <path d="M24 40 a7 7 0 0 1 14 0 Z" fill="var(--color-sun-300)" {...s} strokeWidth={2} />
          <path d="M31 40 v-6" {...s} strokeWidth={1.6} />
        </g>
      )}
      {pic === "gear-sticker" && (
        <g>
          <path
            d="M28 6 h8 l2 7 6 3 6 -4 6 6 -4 6 3 6 7 2 v8 l-7 2 -3 6 4 6 -6 6 -6 -4 -6 3 -2 7 h-8 l-2 -7 -6 -3 -6 4 -6 -6 4 -6 -3 -6 -7 -2 v-8 l7 -2 3 -6 -4 -6 6 -6 6 4 6 -3 Z"
            fill="var(--color-sky-300)"
            {...s}
            transform="translate(4 4) scale(0.875)"
          />
          <circle cx="32" cy="32" r="9" fill="var(--color-white)" {...s} />
          <circle cx="32" cy="32" r="3" fill="var(--color-orange-500)" {...s} strokeWidth={2} />
        </g>
      )}
      {pic === "notebook" && (
        <g>
          <rect x="14" y="8" width="38" height="48" rx="5" fill="var(--color-mint-400)" {...s} />
          <rect x="22" y="18" width="22" height="12" rx="3" fill="var(--color-white)" {...s} strokeWidth={2} />
          <path d="M26 24 h14" stroke="var(--color-ink)" strokeWidth="2" strokeLinecap="round" />
          {[16, 26, 36, 46].map((y) => (
            <path key={y} d={`M10 ${y} h8`} {...s} strokeWidth={3} />
          ))}
          <path d="M22 40 h22 M22 46 h14" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
        </g>
      )}
    </svg>
  );
}

/** ภาพสินค้า: รูปถ่ายจริง (ถ้ามี) → อีโมจิของหมวด */
export function ProductArt({ photo, category, className }: { photo?: string; pic?: ProductPic; art?: StoreCategory; category: ListingCategory; className?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่างใน public/products หรือรูปที่ผู้ขายอัปโหลด
    return <img src={photo} alt="" loading="lazy" className={cn("block rounded-[inherit] object-cover", className)} />;
  }
  return <CategoryArt kind={category} className={className} />;
}
