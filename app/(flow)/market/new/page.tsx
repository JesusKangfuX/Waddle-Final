import type { Metadata } from "next";
import { NewListingScreen } from "@/features/market/market-screens";

export const metadata: Metadata = { title: "ลงขายของ" };

/** ลงขายของในตลาด (ของมือสอง หนังสือ เสื้อผ้า งานฝีมือ) — ของกิน/ขนม/เครื่องดื่มขายผ่าน "เปิดร้าน" (/shop/new) */
export default function Page() {
  return <NewListingScreen />;
}
