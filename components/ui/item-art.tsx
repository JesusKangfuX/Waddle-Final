import { cn } from "@/lib/utils";

/**
 * ภาพสินค้าเฉพาะชิ้น ลายเส้น ink ชุดเดียวกับ FoodArt/CategoryArt (viewBox 64)
 * เลือกจากชื่อสินค้า เพื่อให้ตลาด/เมนูร้านไม่ใช้ภาพเดียวกันซ้ำทั้งหน้า (เช่น คุกกี้ บราวนี่ เค้ก เคยเป็นรูปเค้กหมด)
 */
export type ItemArtKind =
  | "cookie"
  | "brownie"
  | "bread"
  | "sandwich"
  | "bottle-tea"
  | "bottle-purple"
  | "notebook"
  | "fan"
  | "box"
  | "calculator"
  | "gear"
  | "racket";

/** คำในชื่อสินค้า → ภาพ (เรียงจากเจาะจงมากไปน้อย เช่น "คุกกี้ (กล่อง 6 ชิ้น)" ต้องได้คุกกี้ ไม่ใช่กล่อง) */
const TITLE_ART: [RegExp, ItemArtKind][] = [
  [/คุกกี้/, "cookie"],
  [/บราวนี่/, "brownie"],
  [/แซนด์วิช/, "sandwich"],
  [/ขนมปัง/, "bread"],
  [/อัญชัน/, "bottle-purple"],
  [/ขวด/, "bottle-tea"],
  [/สมุด/, "notebook"],
  [/พัดลม/, "fan"],
  [/กล่องเก็บ/, "box"],
  [/เครื่องคิดเลข/, "calculator"],
  [/เกียร์/, "gear"],
  [/แบดมินตัน|ไม้แบด/, "racket"],
];

export function artForTitle(title: string): ItemArtKind | undefined {
  return TITLE_ART.find(([re]) => re.test(title))?.[1];
}

const BROWN = "#c98b4f";
const BROWN_DARK = "#6b4026";

export function ItemArt({ kind, className }: { kind: ItemArtKind; className?: string }) {
  const s = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <svg viewBox="0 0 64 64" aria-hidden focusable="false" className={cn("block", className)}>
      {kind === "cookie" && (
        <g>
          <circle cx="42" cy="24" r="14" fill="#e2a868" {...s} />
          <circle cx="28" cy="36" r="20" fill="#eebb7c" {...s} />
          <path d="M16 28 q4 -8 12 -10" fill="none" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
          <g fill={BROWN_DARK}>
            <path d="M20 31 l4 -2 1 4 -4 1 Z" />
            <path d="M31 27 l4 1 -1 4 -4 -1 Z" />
            <path d="M33 41 l4 0 0 4 -4 0 Z" />
            <path d="M21 43 l3 -2 2 3 -3 2 Z" />
            <path d="M45 17 l3 1 -1 3 -3 -1 Z" />
          </g>
        </g>
      )}
      {kind === "brownie" && (
        <g>
          <path d="M8 30 L30 20 L56 30 L34 41 Z" fill="#8a5434" {...s} />
          <path d="M8 30 V44 L34 56 V41 Z" fill={BROWN_DARK} {...s} />
          <path d="M56 30 V44 L34 56 V41 Z" fill="#7a4a2e" {...s} />
          <path d="M16 30 q8 -4 14 -6 M30 34 q8 -3 14 -6" fill="none" stroke="#b07a52" strokeWidth="2.2" strokeLinecap="round" />
          <g fill="var(--color-white)">
            <circle cx="22" cy="28" r="1.4" />
            <circle cx="38" cy="30" r="1.4" />
            <circle cx="30" cy="35" r="1.4" />
            <circle cx="44" cy="33" r="1.2" />
          </g>
        </g>
      )}
      {kind === "bread" && (
        <g>
          <path d="M16 56 V30 c-7 -2 -7 -16 4 -18 h24 c11 2 11 16 4 18 V56 Z" fill={BROWN} {...s} />
          <path d="M21 51 V31 c-5 -2 -4 -12 3 -13 h16 c7 1 8 11 3 13 V51 Z" fill="var(--color-sun-100)" />
          <rect x="26" y="26" width="12" height="8" rx="2" fill="var(--color-sun-400)" {...s} strokeWidth={2} />
          <g fill="var(--color-white)" stroke="var(--color-ink)" strokeWidth="1">
            <circle cx="25" cy="40" r="1.6" />
            <circle cx="36" cy="44" r="1.6" />
            <circle cx="40" cy="37" r="1.6" />
          </g>
        </g>
      )}
      {kind === "sandwich" && (
        <g>
          <path d="M8 52 L56 52 L32 12 Z" fill="#f1cf8f" {...s} />
          <path d="M15 48 L49 48 L32 19 Z" fill="var(--color-white)" />
          <path d="M10 49 q4 -5 8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="var(--color-grass-500)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M14 44 h36" stroke="var(--color-cheek)" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M8 52 L56 52 L32 12 Z" fill="none" {...s} />
        </g>
      )}
      {(kind === "bottle-tea" || kind === "bottle-purple") && (
        <g>
          <rect x="25" y="5" width="14" height="8" rx="2.5" fill={kind === "bottle-tea" ? "var(--color-white)" : "var(--color-sun-400)"} {...s} />
          <path
            d="M27 13 h10 v4 c7 3 10 8 10 14 v22 c0 3 -2 5 -5 5 h-20 c-3 0 -5 -2 -5 -5 v-22 c0 -6 3 -11 10 -14 Z"
            fill={kind === "bottle-tea" ? "var(--color-orange-500)" : "var(--color-grape-400)"}
            {...s}
          />
          <rect x="17" y="33" width="30" height="12" rx="2.5" fill="var(--color-white)" {...s} strokeWidth={2} />
          <path d="M22 39 h12" stroke={kind === "bottle-tea" ? "var(--color-orange-600)" : "var(--color-grape-700)"} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M22 22 q-2 4 -2 8" fill="none" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
      {kind === "notebook" && (
        <g>
          <rect x="16" y="7" width="38" height="50" rx="5" fill="var(--color-grass-300)" {...s} />
          <rect x="26" y="17" width="20" height="11" rx="2.5" fill="var(--color-white)" {...s} strokeWidth={2} />
          <path d="M30 22.5 h12" stroke="var(--color-grass-700)" strokeWidth="2" strokeLinecap="round" />
          <path d="M26 38 h20 M26 44 h14" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
          {[15, 25, 35, 45].map((y) => (
            <g key={y}>
              <circle cx="16" cy={y} r="3.4" fill="var(--color-white)" {...s} strokeWidth={2} />
              <path d={`M10 ${y} h6`} {...s} strokeWidth={2} />
            </g>
          ))}
        </g>
      )}
      {kind === "fan" && (
        <g>
          <path d="M32 42 V56 M20 58 h24" {...s} strokeWidth={3.5} />
          <circle cx="32" cy="25" r="19" fill="var(--color-sky-100)" {...s} />
          {[0, 120, 240].map((a) => (
            <ellipse key={a} cx="32" cy="15" rx="5.5" ry="9" fill="var(--color-sky-300)" {...s} strokeWidth={2} transform={`rotate(${a} 32 25)`} />
          ))}
          <circle cx="32" cy="25" r="4" fill="var(--color-white)" {...s} strokeWidth={2} />
        </g>
      )}
      {kind === "box" && (
        <g>
          <path d="M8 26 L32 36 V58 L8 48 Z" fill="var(--color-sky-300)" {...s} />
          <path d="M56 26 L32 36 V58 L56 48 Z" fill="var(--color-sky-100)" {...s} />
          <path d="M8 26 L32 16 L56 26 L32 36 Z" fill="var(--color-white)" {...s} />
          <path d="M8 26 L2 19 L26 9 L32 16" fill="var(--color-sky-100)" {...s} />
          <rect x="15" y="38" width="10" height="4" rx="2" transform="rotate(22 20 40)" fill="var(--color-ink)" />
        </g>
      )}
      {kind === "calculator" && (
        <g>
          <rect x="15" y="5" width="34" height="54" rx="6" fill="var(--color-grape-100)" {...s} />
          <rect x="20" y="10" width="24" height="12" rx="2.5" fill="var(--color-mint-100)" {...s} strokeWidth={2} />
          <path d="M33 16 h7" stroke="var(--color-ink)" strokeWidth="2.5" strokeLinecap="round" />
          {[0, 1, 2].map((c) =>
            [0, 1, 2, 3].map((r) => (
              <rect
                key={`${c}-${r}`}
                x={20 + c * 9}
                y={27 + r * 7.5}
                width="6"
                height="5"
                rx="1.6"
                fill={c === 2 && r === 3 ? "var(--color-orange-500)" : "var(--color-white)"}
                {...s}
                strokeWidth={1.6}
              />
            )),
          )}
        </g>
      )}
      {kind === "gear" && (
        <g>
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <rect key={a} x="28" y="7" width="8" height="12" rx="2" fill="var(--color-orange-500)" {...s} transform={`rotate(${a} 32 32)`} />
          ))}
          <circle cx="32" cy="32" r="17" fill="var(--color-orange-500)" {...s} />
          <circle cx="32" cy="32" r="6.5" fill="var(--color-white)" {...s} />
          <path d="M22 25 q3 -5 8 -6" fill="none" stroke="var(--color-white)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
        </g>
      )}
      {kind === "racket" && (
        <g>
          <path d="M34 34 L52 56" {...s} strokeWidth={4} />
          <path d="M46 49 L52 56" stroke="var(--color-red-600)" strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="25" cy="22" rx="14" ry="17" transform="rotate(-40 25 22)" fill="var(--color-white)" {...s} />
          <path d="M14 14 L34 30 M18 9 L38 26 M12 21 L30 36 M17 32 L31 14 M22 36 L36 19 M13 26 L25 10" stroke="var(--color-sky-300)" strokeWidth="1.6" />
          <ellipse cx="25" cy="22" rx="14" ry="17" transform="rotate(-40 25 22)" fill="none" {...s} />
          <path d="M44 14 l8 -6 4 5 -7 6 Z" fill="var(--color-white)" {...s} strokeWidth={2} />
          <circle cx="45" cy="17" r="3" fill="var(--color-orange-500)" {...s} strokeWidth={2} />
        </g>
      )}
    </svg>
  );
}
