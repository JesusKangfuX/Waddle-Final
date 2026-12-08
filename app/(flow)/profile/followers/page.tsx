import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { FollowersScreen } from "@/features/profile/storefront";

export const metadata: Metadata = { title: "ฐานลูกค้า" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <FollowersScreen />
    </Suspense>
  );
}
