import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ReviewScreen } from "@/features/tasks/review-screen";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReviewScreen />
    </Suspense>
  );
}
