import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { MarketScreen } from "@/features/market/market-screens";

export const metadata: Metadata = { title: "ตลาดนักศึกษา" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MarketScreen />
    </Suspense>
  );
}
