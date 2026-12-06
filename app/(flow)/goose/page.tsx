import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GooseScreen } from "@/features/goose/goose-screen";

export const metadata: Metadata = { title: "ห่านของฉัน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GooseScreen />
    </Suspense>
  );
}
