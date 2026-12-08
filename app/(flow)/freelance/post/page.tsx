import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { JobPostFormScreen } from "@/features/freelance/job-screens";

export const metadata: Metadata = { title: "โพสต์งานหาฟรีแลนซ์" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <JobPostFormScreen />
    </Suspense>
  );
}
