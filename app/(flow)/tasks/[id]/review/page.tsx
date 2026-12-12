import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ReviewScreen } from "@/features/tasks/review-screen";

export const metadata: Metadata = { title: "รีวิว" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ReviewScreen />
    </Suspense>
  );
}
