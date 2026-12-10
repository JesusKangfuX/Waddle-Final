import type { Metadata } from "next";
import { Suspense } from "react";
import { FoodListScreen } from "@/features/food/food-list-screen";
import { PageSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "สั่งอาหารในมอ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FoodListScreen />
    </Suspense>
  );
}
