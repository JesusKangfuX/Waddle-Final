import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ReportScreen } from "@/features/safety/safety-screens";

export const metadata: Metadata = { title: "รายงาน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReportScreen />
    </Suspense>
  );
}
