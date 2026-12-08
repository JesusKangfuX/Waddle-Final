import type { Metadata } from "next";
import { LostFoundNewScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "ลงประกาศของหาย / เจอของ" };

export default function Page() {
  return <LostFoundNewScreen />;
}
