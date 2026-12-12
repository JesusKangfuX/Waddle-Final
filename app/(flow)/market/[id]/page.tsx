import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ListingScreen } from "@/features/market/market-screens";

export const metadata: Metadata = { title: "สินค้า" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ListingScreen />
    </Suspense>
  );
}
