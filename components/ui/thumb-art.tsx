import type { LucideIcon } from "lucide-react";
import type { StoreCategory, Tone } from "@/lib/data/types";
import { TONE_SOFT_BG } from "@/lib/services";
import { cn } from "@/lib/utils";
import { EmojiArt } from "@/components/ui/market-art";

/** ภาพอาหารเมื่อไม่มีรูปถ่าย — อิโมจิ 3D ตามหมวด (แทนภาพวาดลายเส้นเดิม) */
const FOOD_EMOJI: Record<StoreCategory, string> = { rice: "🍛", noodle: "🍜", drink: "🧋", snack: "🍪", healthy: "🍵", dessert: "🍰" };

export function FoodArt({ kind, className }: { kind: StoreCategory; className?: string }) {
  return <EmojiArt emoji={FOOD_EMOJI[kind]} className={className} />;
}

const SIZES = { sm: "size-12 p-1.5", md: "size-16 p-2", lg: "size-20 p-2.5", xl: "size-28 p-3" } as const;

/** กระเบื้องภาพย่อ: ภาพอาหาร หรือไอคอนบนพื้นโทนอ่อน */
export function Thumb({
  art,
  photo,
  icon: Icon,
  emoji,
  tone = "orange",
  size = "md",
  className,
}: {
  art?: StoreCategory;
  /** รูปจริง (อาหาร/สินค้า) — มีแล้วแสดงแทนภาพวาด */
  photo?: string;
  icon?: LucideIcon;
  /** ภาพวัตถุ 3D (แทนไอคอนเส้น · D-060) */
  emoji?: string;
  tone?: Tone;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center overflow-hidden rounded-lg border border-line", photo ? SIZES[size].replace(/ p-[\d.]+$/, "") : SIZES[size], TONE_SOFT_BG[tone], className)}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปอาหาร/สินค้าตัวอย่างใน public (CC0) หรือรูปที่ร้านอัปโหลด
        <img src={photo} alt="" loading="lazy" className="size-full object-cover" />
      ) : art ? (
        <FoodArt kind={art} className="size-full" />
      ) : emoji ? (
        <EmojiArt emoji={emoji} className="size-full" />
      ) : Icon ? (
        <Icon className="size-3/5 text-ink" strokeWidth={2} />
      ) : null}
    </span>
  );
}
