import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ItemScreen } from "@/features/food/item-screen";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ItemScreen />
    </Suspense>
  );
}
