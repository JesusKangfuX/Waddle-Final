import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TrackScreen } from "@/features/tasks/track-screen";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TrackScreen />
    </Suspense>
  );
}
