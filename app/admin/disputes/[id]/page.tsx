import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AdminDisputeScreen } from "@/features/admin/admin-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AdminDisputeScreen />
    </Suspense>
  );
}
