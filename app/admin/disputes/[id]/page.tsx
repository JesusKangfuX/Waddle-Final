import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AdminDisputeScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "ข้อพิพาท" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminDisputeScreen />
    </Suspense>
  );
}
