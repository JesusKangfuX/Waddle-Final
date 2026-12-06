import { Suspense } from "react";
import { PageSkeleton } from "@/components/ui/skeleton";
import { ChatThreadScreen } from "@/features/chat/chat-screens";

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChatThreadScreen />
    </Suspense>
  );
}
