import { cn } from "@/lib/utils";

/**
 * โลโก้ Waddle = ห่านตัวเต็มบนวงกลมสีส้ม (รูปจากผู้ใช้ · D-098) + ชื่อ
 * ใช้ที่หัวหน้าแรก (ทั้งสองโหมด) หน้าต้อนรับ หน้าเข้าสู่ระบบ · ไอคอนแท็บเบราว์เซอร์ = app/icon.png · app/favicon.ico · app/apple-icon.png (รูปเดียวกัน)
 */
export function WaddleMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- รูปโลโก้เล็ก ไฟล์คงที่ ไม่ต้องผ่าน next/image
    <img src="/brand/waddle-logo-256.png" alt="" aria-hidden draggable={false} className={cn("block shrink-0 rounded-full", className)} />
  );
}

const SIZES = {
  sm: { mark: "size-7", text: "text-lg" },
  md: { mark: "size-9", text: "text-[22px]" },
  lg: { mark: "size-14", text: "text-[40px]" },
} as const;

export function WaddleLogo({ size = "md", className }: { size?: keyof typeof SIZES; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <WaddleMark className={SIZES[size].mark} />
      <span className={cn("font-display font-bold leading-none tracking-tight text-ink", SIZES[size].text)}>Waddle</span>
    </span>
  );
}
