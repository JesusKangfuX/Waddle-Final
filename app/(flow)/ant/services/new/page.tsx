import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { GigEditorScreen } from "@/features/provider/provider-screens";

export const metadata: Metadata = { title: "เปิดบริการใหม่" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <GigEditorScreen />
    </Suspense>
  );
}
