import { BadgeCheck } from "lucide-react";
import { initialOf } from "@/lib/format";
import { TONE_SOFT_BG } from "@/lib/services";
import type { Tone } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const SIZES = {
  xs: "size-7 text-xs",
  sm: "size-9 text-sm",
  md: "size-12 text-lg",
  lg: "size-16 text-2xl",
  xl: "size-24 text-4xl",
} as const;

/** รูปโปรไฟล์สำเร็จรูป (หน้าห่าน) — เก็บเป็น "preset:<key>" */
export const AVATAR_PRESETS = [
  { key: "goose-orange", label: "ห่านส้ม", bg: "var(--color-orange-100)", extra: "none" },
  { key: "goose-sky", label: "ห่านหมวกฟ้า", bg: "var(--color-sky-100)", extra: "cap" },
  { key: "goose-pink", label: "ห่านโบว์ชมพู", bg: "var(--color-pink-100)", extra: "bow" },
  { key: "goose-mint", label: "ห่านใบไม้", bg: "var(--color-mint-100)", extra: "leaf" },
  { key: "goose-sun", label: "ห่านดอกไม้", bg: "var(--color-sun-100)", extra: "flower" },
  { key: "goose-grape", label: "ห่านแว่น", bg: "var(--color-grape-100)", extra: "glasses" },
] as const;

export type AvatarPresetKey = (typeof AVATAR_PRESETS)[number]["key"];

export const isPresetAvatar = (src?: string) => Boolean(src?.startsWith("preset:"));

/** ภาพหน้าห่านลายเส้นแบบนิ่ง (ไม่ใช่ห่านมาสคอตที่ขยับได้) */
export function GooseFace({ preset, className }: { preset: string; className?: string }) {
  const p = AVATAR_PRESETS.find((x) => x.key === preset) ?? AVATAR_PRESETS[0];
  const s = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      <rect width="64" height="64" fill={p.bg} />
      <path d="M16 66 V44 C16 26 22 15 33 15 C43 15 48 22 48 30 C48 36 45 40 41 42 V66 Z" fill="var(--color-white)" {...s} />
      <path d="M30 15 c-1 -5 3 -8 6 -6" fill="none" {...s} strokeWidth={2.2} />
      <circle cx="37" cy="27" r="2.7" fill="var(--color-ink)" />
      <circle cx="38" cy="26" r="0.9" fill="var(--color-white)" />
      <path d="M46 30 L58 32.5 L46 36.5 Z" fill="var(--color-orange-500)" {...s} strokeWidth={2.2} />
      <circle cx="33" cy="34.5" r="3.2" fill="var(--color-cheek)" opacity="0.85" />
      {p.extra === "cap" && <path d="M22 20 C24 10 40 8 45 17 L52 17 C53 19 50 21 45 21 L22 22 Z" fill="var(--color-sky-500)" {...s} strokeWidth={2.2} />}
      {p.extra === "bow" && (
        <g>
          <path d="M21 18 l-7 -5 v11 Z M21 18 l8 -6 v12 Z" fill="var(--color-pink-400)" {...s} strokeWidth={2} />
          <circle cx="21" cy="18" r="2.3" fill="var(--color-pink-600)" />
        </g>
      )}
      {p.extra === "leaf" && <path d="M33 13 C35 4 45 3 47 6 C44 12 38 14 33 13 Z" fill="var(--color-grass-500)" {...s} strokeWidth={2} />}
      {p.extra === "flower" && (
        <g>
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={24 + 4 * Math.cos((a * Math.PI) / 180)} cy={17 + 4 * Math.sin((a * Math.PI) / 180)} r="3" fill="var(--color-white)" {...s} strokeWidth={1.6} />
          ))}
          <circle cx="24" cy="17" r="2.4" fill="var(--color-sun-400)" />
        </g>
      )}
      {p.extra === "glasses" && (
        <g fill="none" {...s} strokeWidth={2}>
          <circle cx="37" cy="27" r="5.2" />
          <circle cx="26" cy="28" r="4.6" />
          <path d="M31 27.5 h1" />
        </g>
      )}
    </svg>
  );
}

/**
 * รูปโปรไฟล์: รูปที่ผู้ใช้ตั้ง (อัปโหลด) → หน้าห่านสำเร็จรูปที่เลือก → อักษรย่อบนสีประจำตัว
 */
export function Avatar({
  name,
  tone = "sky",
  size = "md",
  verified = false,
  src,
  className,
}: {
  name: string;
  tone?: Tone;
  size?: keyof typeof SIZES;
  verified?: boolean;
  /** รูปโปรไฟล์: data URL / URL หรือ "preset:<key>" */
  src?: string;
  className?: string;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      {src && isPresetAvatar(src) ? (
        <span aria-hidden className={cn("block overflow-hidden rounded-full", SIZES[size])}>
          <GooseFace preset={src.slice("preset:".length)} className="size-full" />
        </span>
      ) : src ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปโปรไฟล์ที่ผู้ใช้อัปโหลด (data URL ในเดโม)
        <img src={src} alt="" className={cn("block rounded-full bg-cream-deep object-cover", SIZES[size])} />
      ) : (
        <span
          aria-hidden
          className={cn(
            // อักษรย่อใช้ Mali (หัวกลม) — ฟอนต์หลักแบบไม่มีหัวทำให้ "พ" ดูเหมือน W
            "grid place-items-center rounded-full font-cute font-bold",
            SIZES[size],
            TONE_SOFT_BG[tone],
            "text-ink-soft",
          )}
        >
          {initialOf(name)}
        </span>
      )}
      {verified ? (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-white">
          <BadgeCheck className="size-5 fill-sky-500 text-white" aria-label="ยืนยันตัวตน มจธ. แล้ว" />
        </span>
      ) : null}
    </span>
  );
}
