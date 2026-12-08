import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GigScreen } from "@/features/freelance/freelance-screens";

export const metadata: Metadata = { title: "บริการฟรีแลนซ์" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GigScreen />
    </Suspense>
  );
}
