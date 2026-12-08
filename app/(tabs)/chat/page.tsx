import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatListScreen } from "@/features/chat/chat-screens";
import { PageSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "แชท" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChatListScreen />
    </Suspense>
  );
}
