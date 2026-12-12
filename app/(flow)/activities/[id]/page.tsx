import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ActivityScreen } from "@/features/activities/activity-screens";

export const metadata: Metadata = { title: "กิจกรรม" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ActivityScreen />
    </Suspense>
  );
}
