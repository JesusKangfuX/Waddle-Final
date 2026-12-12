import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AntJobScreen } from "@/features/ant/ant-screens";

export const metadata: Metadata = { title: "งานที่รับ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AntJobScreen />
    </Suspense>
  );
}
