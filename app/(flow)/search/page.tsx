import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { SearchScreen } from "@/features/home/search-screen";

export const metadata: Metadata = { title: "ค้นหา" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <SearchScreen />
    </Suspense>
  );
}
