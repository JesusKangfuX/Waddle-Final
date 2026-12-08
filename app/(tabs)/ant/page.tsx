import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ProviderHomeScreen } from "@/features/provider/provider-screens";

export const metadata: Metadata = { title: "โหมดรับงาน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProviderHomeScreen />
    </Suspense>
  );
}
