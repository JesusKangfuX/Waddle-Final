import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LostFoundDetailScreen } from "@/features/lost-found/lost-found-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LostFoundDetailScreen />
    </Suspense>
  );
}
