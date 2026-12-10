import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ShopManageScreen } from "@/features/shop/shop-screens";

export const metadata: Metadata = { title: "ออเดอร์ร้าน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShopManageScreen initialTab="orders" />
    </Suspense>
  );
}
