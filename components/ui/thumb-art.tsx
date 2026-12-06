import type { LucideIcon } from "lucide-react";
import type { StoreCategory, Tone } from "@/lib/data/types";
import { artForTitle, ItemArt } from "@/components/ui/item-art";
import { TONE_ICON, TONE_SOFT_BG } from "@/lib/services";
import { cn } from "@/lib/utils";

/** ภาพอาหารลายเส้น ink (DECISIONS D-014) — viewBox 64 */
export function FoodArt({ kind, className }: { kind: StoreCategory; className?: string }) {
  const s = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      {kind === "rice" && (
        <g>
          <path d="M8 33 h48 c0 13 -10 21 -24 21 S8 46 8 33 Z" fill="var(--color-white)" {...s} />
          <path d="M11 39 h42" stroke="var(--color-orange-500)" strokeWidth="3" />
          <path d="M13 33 C14 20 50 20 51 33 Z" fill="var(--color-white)" {...s} />
          <path d="M25 26 c-4 -6 6 -11 10 -6 c6 -3 10 4 5 8 c-3 4 -12 4 -15 -2 Z" fill="var(--color-white)" {...s} />
          <circle cx="33" cy="25" r="4" fill="var(--color-sun-400)" {...s} />
          <path d="M44 28 c3 -5 7 -4 8 -1 c-3 3 -6 3 -8 1 Z" fill="var(--color-grass-500)" {...s} />
        </g>
      )}
      {kind === "noodle" && (
        <g>
          <path d="M44 6 L30 30 M52 9 L36 31" stroke="var(--color-orange-700)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M6 30 h52 c0 14 -11 24 -26 24 S6 44 6 30 Z" fill="var(--color-orange-500)" {...s} />
          <ellipse cx="32" cy="30" rx="26" ry="6" fill="var(--color-sun-100)" {...s} />
          <path d="M14 30 q4 -4 8 0 t8 0 t8 0 t8 0" fill="none" {...s} stroke="var(--color-sun-700)" />
          <circle cx="20" cy="28" r="3" fill="var(--color-grass-500)" {...s} strokeWidth={2} />
          <path d="M14 44 h36" stroke="var(--color-white)" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
        </g>
      )}
      {kind === "drink" && (
        <g>
          <path d="M37 4 L33 20" {...s} strokeWidth={4} />
          <path d="M37 4 L33 20" stroke="var(--color-red-600)" strokeWidth="2" strokeLinecap="round" />
          <path d="M18 18 h28 l-4 38 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="var(--color-orange-100)" {...s} />
          <path d="M19.4 30 h25.2 l-2.6 26 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="var(--color-orange-500)" />
          <path d="M18 18 h28 l-4 38 c0 2 -2 4 -4 4 h-12 c-2 0 -4 -2 -4 -4 Z" fill="none" {...s} />
          <rect x="15" y="14" width="34" height="6" rx="3" fill="var(--color-white)" {...s} />
          <g fill="var(--color-ink)">
            <circle cx="26" cy="52" r="2.6" />
            <circle cx="33" cy="54" r="2.6" />
            <circle cx="39" cy="51" r="2.6" />
            <circle cx="29" cy="47" r="2.6" />
          </g>
        </g>
      )}
      {kind === "snack" && (
        <g>
          <path d="M12 56 L50 10" stroke="var(--color-orange-700)" strokeWidth="3.5" strokeLinecap="round" />
          {[
            [22, 44],
            [31, 33],
            [40, 22],
          ].map(([x, y]) => (
            <g key={x}>
              <circle cx={x} cy={y} r="8" fill="var(--color-orange-500)" {...s} />
              <path d={`M${x - 4} ${y - 3} a5 5 0 0 1 5 -3`} fill="none" stroke="var(--color-white)" strokeWidth="2" strokeLinecap="round" />
            </g>
          ))}
        </g>
      )}
      {kind === "healthy" && (
        <g>
          <path d="M14 26 c-2 -10 10 -14 14 -6 c2 -9 16 -8 14 2 c8 -4 14 6 6 10 Z" fill="var(--color-grass-500)" {...s} />
          <circle cx="24" cy="27" r="5" fill="var(--color-red-600)" {...s} />
          <circle cx="40" cy="25" r="4" fill="var(--color-sun-400)" {...s} />
          <path d="M8 31 h48 c0 13 -10 22 -24 22 S8 44 8 31 Z" fill="var(--color-white)" {...s} />
          <path d="M14 38 h36" stroke="var(--color-grass-300)" strokeWidth="3" />
        </g>
      )}
      {kind === "dessert" && (
        <g>
          <path d="M12 54 h40 l-6 -30 h-28 Z" fill="var(--color-sky-100)" {...s} />
          <path d="M14.5 44 h35" stroke="var(--color-cheek)" strokeWidth="4" />
          <path d="M16 34 h32" stroke="var(--color-sun-400)" strokeWidth="4" />
          <path d="M12 54 h40 l-6 -30 h-28 Z" fill="none" {...s} />
          <path d="M16 24 c2 -10 30 -10 32 0 Z" fill="var(--color-white)" {...s} />
          <circle cx="32" cy="13" r="5" fill="var(--color-red-600)" {...s} />
          <path d="M32 8 q3 -5 7 -5" fill="none" {...s} />
        </g>
      )}
    </svg>
  );
}

const SIZES = { sm: "size-12 p-1.5", md: "size-16 p-2", lg: "size-20 p-2.5", xl: "size-28 p-3" } as const;

/** กระเบื้องภาพย่อ: ภาพอาหาร หรือไอคอนบนพื้นโทนอ่อน */
export function Thumb({
  art,
  title,
  icon: Icon,
  tone = "orange",
  size = "md",
  className,
}: {
  art?: StoreCategory;
  /** ชื่อสินค้า — ถ้าตรงกับภาพเฉพาะชิ้น (คุกกี้ บราวนี่ ฯลฯ) จะใช้ภาพนั้นแทนภาพหมวด */
  title?: string;
  icon?: LucideIcon;
  tone?: Tone;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const item = title ? artForTitle(title) : undefined;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center rounded-lg border border-line", SIZES[size], TONE_SOFT_BG[tone], className)}
    >
      {item ? (
        <ItemArt kind={item} className="size-full" />
      ) : art ? (
        <FoodArt kind={art} className="size-full" />
      ) : Icon ? (
        <Icon className={cn("size-3/5", TONE_ICON[tone])} strokeWidth={2} />
      ) : null}
    </span>
  );
}
