import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LeadsScreen } from "@/features/provider/provider-screens";

export const metadata: Metadata = { title: "ลูกค้าโพสต์หาฟรีแลนซ์" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LeadsScreen />
    </Suspense>
  );
}
