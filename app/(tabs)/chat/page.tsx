import type { Metadata } from "next";
import { ChatListScreen } from "@/features/chat/chat-screens";

export const metadata: Metadata = { title: "แชท" };

export default function Page() {
  return <ChatListScreen />;
}
