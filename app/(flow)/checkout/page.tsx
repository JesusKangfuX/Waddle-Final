import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { CheckoutScreen } from "@/features/tasks/checkout-screen";

export const metadata: Metadata = { title: "ชำระเงิน (DEMO)" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CheckoutScreen />
    </Suspense>
  );
}
