import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { NewActivityScreen } from "@/features/activities/activity-screens";

export const metadata: Metadata = { title: "สร้างกิจกรรม" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewActivityScreen />
    </Suspense>
  );
}
