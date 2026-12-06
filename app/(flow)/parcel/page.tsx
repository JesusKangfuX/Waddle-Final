import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ParcelScreen } from "@/features/parcel/parcel-screen";

export const metadata: Metadata = { title: "ส่งพัสดุ" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ParcelScreen />
    </Suspense>
  );
}
