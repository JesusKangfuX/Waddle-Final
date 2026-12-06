/**
 * ตัวกระจายเหตุการณ์ "ข้อมูลเปลี่ยนแล้ว" ภายในแท็บ (โหมด supabase)
 * - rpc() เรียก emitChange() ทุกครั้งที่เขียนสำเร็จ → useQuery ดึงใหม่ทันที ไม่ต้องรอ Realtime
 * - subscribe() ของ DataSource (lib/data/supabase/chat.ts) ฟังผ่าน onChange()
 * - เปลี่ยนสถานะล็อกอิน / Realtime ก็เรียก emitChange() ได้
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let scheduled = false;

/** ลงทะเบียนฟัง — คืนฟังก์ชันเลิกฟัง */
export function onChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** แจ้งทุกคนที่ฟังอยู่ (รวบหลายครั้งในรอบเดียวกันเป็นครั้งเดียว) */
export function emitChange(): void {
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    for (const l of [...listeners]) {
      try {
        l();
      } catch {
        /* ผู้ฟังพังไม่กระทบคนอื่น */
      }
    }
  });
}
