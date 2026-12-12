import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LostFoundDetailScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "ของหาย" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LostFoundDetailScreen />
    </Suspense>
  );
}
