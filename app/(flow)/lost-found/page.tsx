import type { Metadata } from "next";
import { LostFoundBoardScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "Lost & Found" };

export default function Page() {
  return <LostFoundBoardScreen />;
}
