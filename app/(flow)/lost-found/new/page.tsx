import type { Metadata } from "next";
import { LostFoundNewScreen } from "@/features/lost-found/lost-found-screens";

export const metadata: Metadata = { title: "ลงประกาศ Lost & Found" };

export default function Page() {
  return <LostFoundNewScreen />;
}
