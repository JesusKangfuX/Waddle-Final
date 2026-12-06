import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AdminRequestsScreen } from "@/features/admin/admin-requests";

export const metadata: Metadata = { title: "การคัดกรองอัตโนมัติ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminRequestsScreen />
    </Suspense>
  );
}
