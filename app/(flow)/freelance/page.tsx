import type { Metadata } from "next";
import { Suspense } from "react";
import { GuestTabBar } from "@/components/ui/guest-tab-bar";
import { PageSkeleton } from "@/components/ui/skeleton";
import { FreelanceScreen } from "@/features/freelance/freelance-screens";

export const metadata: Metadata = { title: "จ้างฟรีแลนซ์" };

export default function Page() {
  return (
    <>
      <Suspense fallback={<PageSkeleton />}>
        <FreelanceScreen />
      </Suspense>
      {/* ผู้เยี่ยมชม: เมนูล่างลิงก์มาหน้านี้ จึงต้องมีเมนูให้ไปต่อ (เข้าสู่ระบบแล้วไม่แสดง) */}
      <GuestTabBar />
    </>
  );
}
