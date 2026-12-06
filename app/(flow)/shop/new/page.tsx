import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ShopNewScreen } from "@/features/shop/shop-screens";

export const metadata: Metadata = { title: "เปิดร้าน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ShopNewScreen />
    </Suspense>
  );
}
