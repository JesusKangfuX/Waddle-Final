import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { VerifyScreen } from "@/features/account/verify-screen";

export const metadata: Metadata = { title: "ยืนยันตัวตน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <VerifyScreen />
    </Suspense>
  );
}
