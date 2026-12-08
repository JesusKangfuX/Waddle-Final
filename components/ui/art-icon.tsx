import { EmojiArt } from "@/components/ui/market-art";
import { cn } from "@/lib/utils";

/**
 * ไอคอนภาพวัตถุ 3D แบบ Fastwork (D-053/D-056) — ใช้ทั้งเมนูฟรีแลนซ์และเมนูงานในมอให้เป็นโทนเดียวกัน
 * ค่าเริ่มต้นเป็นสีจริงเสมอ — แอปใช้บนมือถือ ไม่มีการชี้เมาส์ (D-063)
 * muted = โทนเทาอมฟ้า ใช้เฉพาะบอกสถานะ เช่น แท็บ/หมวดที่ยังไม่ได้เลือก หรือโพสต์ที่ปิดแล้ว
 */
export function ArtIcon({ emoji, muted = false, className }: { emoji: string; muted?: boolean; className?: string }) {
  return (
    <span className={cn("inline-grid place-items-center transition", muted && "art-muted")}>
      <EmojiArt emoji={emoji} className={cn("size-11", className)} />
    </span>
  );
}
