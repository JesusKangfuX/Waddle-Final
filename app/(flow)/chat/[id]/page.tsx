import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ChatThreadScreen } from "@/features/chat/chat-screens";

export const metadata: Metadata = { title: "แชท" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChatThreadScreen />
    </Suspense>
  );
}
