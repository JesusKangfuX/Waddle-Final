import type { StoreCategory, Tone } from "@/lib/data/types";
import { emoji3d } from "@/lib/emoji3d";
import { cn } from "@/lib/utils";

/** สีกันสาด/ป้ายตามโทนร้าน */
const AWNING: Record<Tone, string> = {
  orange: "var(--color-orange-500)",
  red: "var(--color-red-600)",
  sun: "var(--color-sun-400)",
  grass: "var(--color-grass-500)",
  sky: "var(--color-sky-500)",
  ink: "var(--color-ink-soft)",
};

/** ของที่วางบนเคาน์เตอร์ ตามประเภทร้าน */
const COUNTER_EMOJI: Record<StoreCategory, string> = {
  rice: "🍛",
  noodle: "🍜",
  drink: "🧋",
  snack: "🍪",
  healthy: "🥗",
  dessert: "🍰",
};

/**
 * ภาพหน้าร้านแบบภาพวาด (D-090) — ร้านในโรงอาหาร/ในมอ ใช้แทนรูปอาหาร
 * เรียบ สะอาด ไม่หรูหรา: กันสาดลายทาง · ป้ายชื่อร้าน · เคาน์เตอร์ · ตู้กระจก
 * ถ้ามีรูปถ่ายหน้าร้านจริงค่อยเปลี่ยนเป็นรูป (Store.photo)
 */
export function StorefrontArt({
  name,
  tone,
  category,
  emoji,
  fit = "cover",
  className,
}: {
  name: string;
  tone: Tone;
  category: StoreCategory;
  emoji?: string;
  /** cover = เต็มกรอบ (ภาพย่อ) · contain = เห็นทั้งร้าน (ปกร้านแบบกว้าง) */
  fit?: "cover" | "contain";
  className?: string;
}) {
  const c = AWNING[tone];
  const icon = emoji3d(emoji ?? COUNTER_EMOJI[category]);
  const sign = name.length > 14 ? `${name.slice(0, 13)}…` : name;
  const stripes = Array.from({ length: 8 }, (_, i) => i);
  return (
    <svg viewBox="0 0 160 120" role="img" aria-label={`หน้าร้าน ${name}`} className={cn("block", className)} preserveAspectRatio={fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"}>
      {/* ผนังโรงอาหาร + พื้นกระเบื้อง */}
      <rect width="160" height="120" fill="var(--color-cream)" />
      <rect y="96" width="160" height="24" fill="var(--color-cream-deep)" />
      {[0, 32, 64, 96, 128].map((x) => (
        <line key={x} x1={x} y1="96" x2={x} y2="120" stroke="white" strokeWidth="1.2" />
      ))}
      {/* ป้ายชื่อร้าน */}
      <rect x="18" y="8" width="124" height="22" rx="5" fill="white" stroke={c} strokeWidth="2" />
      {/* data-i18n-full: โหมดภาษาอังกฤษแปลชื่อเต็มแล้วตัดให้พอดีป้าย (D-110) */}
      <text x="80" y="23.5" textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--color-ink)" style={{ fontFamily: "inherit" }} data-i18n-full={name} data-i18n-max={18}>
        {sign}
      </text>
      {/* กันสาดลายทาง */}
      <path d="M10 34 H150 L146 50 H14 Z" fill="white" />
      {stripes.map((i) => (
        <path key={i} d={`M${10 + i * 17.5} 34 h8.75 l-0.5 16 h-8.75 z`} fill={c} />
      ))}
      {stripes.map((i) => (
        <circle key={`d${i}`} cx={14.4 + i * 17.5} cy="50" r="4.4" fill={i % 2 ? "white" : c} />
      ))}
      {/* ตัวร้าน: ตู้กระจกด้านหลัง + เคาน์เตอร์ */}
      <rect x="20" y="54" width="120" height="42" fill="white" />
      <rect x="28" y="58" width="48" height="20" rx="3" fill="var(--color-sky-100)" stroke="var(--color-line)" />
      <line x1="52" y1="58" x2="52" y2="78" stroke="var(--color-line)" />
      <rect x="84" y="58" width="48" height="20" rx="3" fill="var(--color-sky-100)" stroke="var(--color-line)" />
      <line x1="108" y1="58" x2="108" y2="78" stroke="var(--color-line)" />
      <rect x="16" y="80" width="128" height="16" rx="3" fill={c} opacity="0.9" />
      <rect x="16" y="80" width="128" height="4" rx="2" fill="white" opacity="0.5" />
      {/* ของเด่นของร้านบนเคาน์เตอร์ */}
      {icon ? <image href={icon} x="62" y="56" width="36" height="36" /> : null}
      {/* กระถางต้นไม้ */}
      <rect x="146" y="86" width="9" height="10" rx="2" fill="var(--color-orange-100)" />
      <circle cx="150.5" cy="82" r="6" fill="var(--color-grass-500)" />
    </svg>
  );
}
