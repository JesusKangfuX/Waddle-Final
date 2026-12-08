import type { Metadata } from "next";
import { LostFoundBoardScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "ของหาย / เจอของ" };

export default function Page() {
  return <LostFoundBoardScreen />;
}
