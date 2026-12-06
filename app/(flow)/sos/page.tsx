import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SosScreen } from "@/features/safety/safety-screens";

export const metadata: Metadata = { title: "SOS" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SosScreen />
    </Suspense>
  );
}
