import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { FreelanceCategoryScreen } from "@/features/freelance/freelance-screens";

export const metadata: Metadata = { title: "ฟรีแลนซ์ตามหมวด" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FreelanceCategoryScreen />
    </Suspense>
  );
}
