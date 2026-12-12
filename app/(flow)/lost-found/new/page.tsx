import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { LostFoundNewScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "ลงประกาศของหาย / เจอของ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LostFoundNewScreen />
    </Suspense>
  );
}
