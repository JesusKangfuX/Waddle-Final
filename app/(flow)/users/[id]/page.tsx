import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { UserScreen } from "@/features/profile/profile-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <UserScreen />
    </Suspense>
  );
}
