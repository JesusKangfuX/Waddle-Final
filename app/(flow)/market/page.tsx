import type { Metadata } from "next";
import { Suspense } from "react";
import { GuestTabBar } from "@/components/ui/guest-tab-bar";
import { PageSkeleton } from "@/components/ui/skeleton";
import { MarketScreen } from "@/features/market/market-screens";

export const metadata: Metadata = { title: "ตลาดนักศึกษา" };

export default function Page() {
  return (
    <>
      <Suspense fallback={<PageSkeleton />}>
        <MarketScreen />
      </Suspense>
      {/* ผู้เยี่ยมชม: เมนูล่างลิงก์มาหน้านี้ จึงต้องมีเมนูให้ไปต่อ (เข้าสู่ระบบแล้วไม่แสดง) */}
      <GuestTabBar coverAction />
    </>
  );
}
