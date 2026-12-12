import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TrackerScreen } from "@/features/tasks/tracker-screen";

export const metadata: Metadata = { title: "รายละเอียดงาน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TrackerScreen />
    </Suspense>
  );
}
