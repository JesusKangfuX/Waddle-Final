import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { DisputeScreen } from "@/features/tasks/dispute-screen";

export const metadata: Metadata = { title: "แจ้งปัญหา" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DisputeScreen />
    </Suspense>
  );
}
