import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { AntJobScreen } from "@/features/ant/ant-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <AntJobScreen />
    </Suspense>
  );
}
