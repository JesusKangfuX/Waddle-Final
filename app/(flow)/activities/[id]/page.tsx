import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ActivityScreen } from "@/features/activities/activity-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ActivityScreen />
    </Suspense>
  );
}
