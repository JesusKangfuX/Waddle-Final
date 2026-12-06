import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StoreScreen } from "@/features/food/store-screen";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <StoreScreen />
    </Suspense>
  );
}
