import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ProviderJobsScreen } from "@/features/provider/provider-screens";

export const metadata: Metadata = { title: "งานที่รับ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProviderJobsScreen />
    </Suspense>
  );
}
