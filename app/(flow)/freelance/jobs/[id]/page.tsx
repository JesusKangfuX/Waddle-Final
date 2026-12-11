import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { JobPostScreen } from "@/features/freelance/job-screens";

export const metadata: Metadata = { title: "รายละเอียดงาน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JobPostScreen />
    </Suspense>
  );
}
