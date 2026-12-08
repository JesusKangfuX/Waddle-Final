import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { MyServicesScreen } from "@/features/provider/provider-screens";

export const metadata: Metadata = { title: "บริการของฉัน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MyServicesScreen />
    </Suspense>
  );
}
