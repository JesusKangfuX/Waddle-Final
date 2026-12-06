import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RequestDetailScreen } from "@/features/request/request-screens";

export const metadata: Metadata = { title: "คำขอของฉัน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestDetailScreen />
    </Suspense>
  );
}
