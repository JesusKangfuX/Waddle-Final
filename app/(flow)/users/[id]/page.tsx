import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { UserScreen } from "@/features/profile/profile-screens";

export const metadata: Metadata = { title: "โปรไฟล์" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <UserScreen />
    </Suspense>
  );
}
