import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { NewRequestScreen } from "@/features/request/request-screens";

export const metadata: Metadata = { title: "ฝากอะไรดี" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <NewRequestScreen />
    </Suspense>
  );
}
