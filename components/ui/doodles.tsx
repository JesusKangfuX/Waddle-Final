import { cn } from "@/lib/utils";

/**
 * ลายเส้นตกแต่งสไตล์โปสเตอร์การ์ตูน (ประกาย ดาว หัวใจ เส้นหยัก)
 * ใช้ประดับโปสเตอร์/หัวหน้าเท่านั้น — aria-hidden เสมอ และอย่าวางทับข้อความ
 */
const stroke = { stroke: "var(--color-ink)", strokeWidth: 2.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export function Sparkle({ className, fill = "var(--color-sun-400)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden focusable="false" className={cn("block", className)}>
      <path d="M16 2 C17.5 11 21 14.5 30 16 C21 17.5 17.5 21 16 30 C14.5 21 11 17.5 2 16 C11 14.5 14.5 11 16 2 Z" fill={fill} {...stroke} />
    </svg>
  );
}

export function Star({ className, fill = "var(--color-sun-400)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden focusable="false" className={cn("block", className)}>
      <path d="M16 3 l3.9 8.2 8.9 1.2 -6.5 6.2 1.6 8.9 L16 23.2 8.1 27.5 9.7 18.6 3.2 12.4 l8.9 -1.2 Z" fill={fill} {...stroke} />
    </svg>
  );
}

export function Heart({ className, fill = "var(--color-pink-400)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden focusable="false" className={cn("block", className)}>
      <path d="M16 27 C6 20 3 15 3 10.5 C3 6.5 6 4 9.5 4 C12.5 4 14.5 6 16 8.5 C17.5 6 19.5 4 22.5 4 C26 4 29 6.5 29 10.5 C29 15 26 20 16 27 Z" fill={fill} {...stroke} />
    </svg>
  );
}

export function Squiggle({ className, color = "var(--color-ink)" }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 64 16" aria-hidden focusable="false" className={cn("block", className)}>
      <path d="M3 9 q6.5 -8 13 0 t13 0 t13 0 t13 0" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Blob({ className, fill = "var(--color-sky-300)" }: { className?: string; fill?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden focusable="false" className={cn("block", className)}>
      <circle cx="16" cy="16" r="11" fill={fill} {...stroke} />
    </svg>
  );
}
