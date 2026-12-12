import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TrackScreen } from "@/features/tasks/track-screen";

export const metadata: Metadata = { title: "ติดตามงาน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TrackScreen />
    </Suspense>
  );
}
