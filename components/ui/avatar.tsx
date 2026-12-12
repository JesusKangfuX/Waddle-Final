import { BadgeCheck } from "lucide-react";
import { initialOf } from "@/lib/format";
import { TONE_SOFT_BG } from "@/lib/services";
import type { Tone } from "@/lib/data/types";
import { cn } from "@/lib/utils";

const SIZES = {
  "2xs": "size-[22px] text-[10px]",
  xs: "size-7 text-xs",
  sm: "size-9 text-sm",
  md: "size-12 text-lg",
  mdm: "size-14 text-xl",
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
  // ห่านประจำสายงานฟรีแลนซ์ (ใช้กับฟรีแลนซ์ตัวอย่าง · ผู้ใช้เลือกเองได้)
  { key: "goose-coder", label: "ห่านสายโค้ด", bg: "var(--color-sky-100)", extra: "coder" },
  { key: "goose-designer", label: "ห่านนักออกแบบ", bg: "var(--color-red-100)", extra: "beret" },
  { key: "goose-artist", label: "ห่านนักวาด", bg: "var(--color-pink-100)", extra: "pencil" },
  { key: "goose-photo", label: "ห่านช่างภาพ", bg: "var(--color-sun-100)", extra: "camera" },
  { key: "goose-writer", label: "ห่านนักแปล", bg: "var(--color-grass-100)", extra: "bubble" },
  { key: "goose-tutor", label: "ห่านติวเตอร์", bg: "var(--color-orange-100)", extra: "gradcap" },
  { key: "goose-maker", label: "ห่านช่าง 3D", bg: "var(--color-grape-100)", extra: "hardhat" },
  { key: "goose-tech", label: "ห่านไอที", bg: "var(--color-mint-100)", extra: "headset" },
  { key: "goose-music", label: "ห่านนักดนตรี", bg: "var(--color-cream-deep)", extra: "music" },
  { key: "goose-beauty", label: "ห่านช่างแต่งหน้า", bg: "var(--color-orange-50)", extra: "crown" },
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
      {(p.extra === "glasses" || p.extra === "coder") && (
        <g fill="none" {...s} strokeWidth={2}>
          <circle cx="37" cy="27" r="5.2" />
          <circle cx="26" cy="28" r="4.6" />
          <path d="M31 27.5 h1" />
        </g>
      )}
      {p.extra === "coder" && (
        <g>
          <rect x="5" y="45" width="27" height="16" rx="2.5" fill="var(--color-ink)" />
          <text x="18.5" y="56" fontSize="8" fontWeight="700" textAnchor="middle" fill="var(--color-sky-300)" fontFamily="ui-monospace, monospace">
            {"</>"}
          </text>
          <rect x="3" y="60" width="31" height="3.5" rx="1.75" fill="var(--color-ink)" />
        </g>
      )}
      {p.extra === "beret" && (
        <g>
          <path d="M18 19 C16 11 26 6 36 6.5 C46 7 51 12 47 16.5 C42 20 26 21 18 19 Z" fill="var(--color-red-600)" {...s} strokeWidth={2} />
          <path d="M34 6.8 l1.5 -3.8" {...s} strokeWidth={2.4} fill="none" />
        </g>
      )}
      {p.extra === "pencil" && (
        <g transform="rotate(-18 10 30)">
          <rect x="6" y="9" width="7" height="27" rx="1.5" fill="var(--color-sun-400)" {...s} strokeWidth={1.8} />
          <path d="M6 13 h7" {...s} strokeWidth={1.6} />
          <path d="M6 36 L9.5 44 L13 36 Z" fill="var(--color-cream)" {...s} strokeWidth={1.8} />
          <path d="M8.4 41.5 L9.5 44 L10.6 41.5 Z" fill="var(--color-ink)" />
        </g>
      )}
      {p.extra === "camera" && (
        <g>
          <path d="M19 46 C21 40 31 39 40 44" fill="none" stroke="var(--color-red-600)" strokeWidth="2" strokeLinecap="round" />
          <rect x="15" y="40.5" width="8" height="5" rx="1.5" fill="var(--color-ink)" />
          <rect x="9" y="44" width="28" height="18" rx="3.5" fill="var(--color-ink)" />
          <circle cx="23" cy="53" r="6.2" fill="var(--color-sky-300)" stroke="var(--color-white)" strokeWidth="2" />
          <circle cx="21" cy="51" r="1.6" fill="var(--color-white)" />
          <circle cx="33" cy="48" r="1.3" fill="var(--color-sun-400)" />
        </g>
      )}
      {p.extra === "bubble" && (
        <g>
          <path d="M5 4 h19 a3 3 0 0 1 3 3 v10 a3 3 0 0 1 -3 3 h-11 l-5 4.5 v-4.5 h-3 a3 3 0 0 1 -3 -3 v-10 a3 3 0 0 1 3 -3 Z" fill="var(--color-white)" {...s} strokeWidth={1.8} />
          <text x="15" y="15.5" fontSize="8.5" fontWeight="700" textAnchor="middle" fill="var(--color-grass-700)">
            ก⇄A
          </text>
        </g>
      )}
      {p.extra === "gradcap" && (
        <g>
          <path d="M24 17 V22.5 C29 25.5 39 25.5 44 22.5 V17" fill="var(--color-ink)" {...s} strokeWidth={1.6} />
          <path d="M15 14.5 L34 7.5 L53 14.5 L34 21.5 Z" fill="var(--color-ink)" {...s} strokeWidth={1.6} />
          <path d="M34 14.5 L52 15 V24" fill="none" stroke="var(--color-sun-400)" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="52" cy="25.5" r="2" fill="var(--color-sun-400)" />
        </g>
      )}
      {p.extra === "hardhat" && (
        <g>
          <path d="M20 19 C20 9.5 32 6 39 8 C45 10 47 14 47 19 Z" fill="var(--color-sun-400)" {...s} strokeWidth={2} />
          <rect x="15" y="17.5" width="36" height="4.2" rx="2.1" fill="var(--color-sun-400)" {...s} strokeWidth={1.8} />
          <path d="M33 8.5 V17.5" {...s} strokeWidth={1.8} fill="none" />
        </g>
      )}
      {(p.extra === "headset" || p.extra === "music") && (
        <g>
          <path d="M20 30 C17 12 46 9 46.5 24" fill="none" {...s} strokeWidth={3} />
          <rect x="14.5" y="25" width="8.5" height="12" rx="3.5" fill={p.extra === "music" ? "var(--color-pink-400)" : "var(--color-sky-500)"} {...s} strokeWidth={1.8} />
          {p.extra === "headset" && (
            <g>
              <path d="M18.5 37 C20 42.5 26 44 31 41.5" fill="none" {...s} strokeWidth={2} />
              <circle cx="32" cy="41" r="2.3" fill="var(--color-ink)" />
            </g>
          )}
        </g>
      )}
      {p.extra === "music" && (
        <g fill="var(--color-ink)">
          <path d="M7.5 19 V7 l9 -2.2 V16.5" fill="none" {...s} strokeWidth={2} />
          <ellipse cx="5.6" cy="19.2" rx="2.6" ry="2.1" />
          <ellipse cx="14.6" cy="16.8" rx="2.6" ry="2.1" />
          <path d="M53 41 v7.5" {...s} strokeWidth={1.8} fill="none" />
          <ellipse cx="51.3" cy="48.8" rx="2.1" ry="1.7" />
        </g>
      )}
      {p.extra === "crown" && (
        <g>
          {[
            [19, 18, "var(--color-pink-400)"],
            [27, 12.5, "var(--color-sun-400)"],
            [36.5, 10.5, "var(--color-pink-400)"],
            [45, 13.5, "var(--color-sky-300)"],
          ].map(([x, y, c]) => (
            <g key={`${x}`}>
              {[0, 90, 180, 270].map((a) => (
                <circle key={a} cx={Number(x) + 2.4 * Math.cos((a * Math.PI) / 180)} cy={Number(y) + 2.4 * Math.sin((a * Math.PI) / 180)} r="2.1" fill={String(c)} {...s} strokeWidth={1.1} />
              ))}
              <circle cx={Number(x)} cy={Number(y)} r="1.4" fill="var(--color-white)" />
            </g>
          ))}
          <path d="M52 44 l1.4 3.3 l3.3 1.4 l-3.3 1.4 l-1.4 3.3 l-1.4 -3.3 l-3.3 -1.4 l3.3 -1.4 Z" fill="var(--color-sun-400)" />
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
  online = false,
  src,
  className,
}: {
  name: string;
  tone?: Tone;
  size?: keyof typeof SIZES;
  verified?: boolean;
  /** จุดเขียว = ออนไลน์อยู่ */
  online?: boolean;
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
        <img loading="lazy" decoding="async" src={src} alt="" className={cn("block rounded-full bg-cream-deep object-cover", SIZES[size])} />
      ) : (
        <span
          aria-hidden
          // โหมดภาษาอังกฤษ: ตัวแปลเปลี่ยนเป็นอักษรแรกของชื่อที่แปลแล้ว (Fah → F) · D-110
          data-i18n-initial={name}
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
      {online ? (
        <span
          role="img"
          aria-label="ออนไลน์อยู่"
          className="absolute bottom-0 right-0 size-3.5 rounded-full border-2 border-white bg-[#22c55e] shadow-[0_0_0_1px_rgba(34,197,94,0.25),0_0_5px_rgba(34,197,94,0.5)]"
        />
      ) : null}
      {verified ? (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-white">
          <BadgeCheck className={cn(size === "xs" || size === "sm" ? "size-3.5" : "size-5", "fill-sky-500 text-white")} aria-label="ยืนยันตัวตน มจธ. แล้ว" />
        </span>
      ) : null}
    </span>
  );
}
