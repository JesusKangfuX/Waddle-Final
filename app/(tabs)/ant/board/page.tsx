import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CampusBoardScreen } from "@/features/ant/ant-screens";

export const metadata: Metadata = { title: "งานด่วนในมอ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CampusBoardScreen />
    </Suspense>
  );
}
