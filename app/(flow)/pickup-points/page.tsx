import type { Metadata } from "next";
import { PickupPointsScreen } from "@/features/pickup/pickup-points-screen";

export const metadata: Metadata = { title: "จุดนัดรับ" };

export default function Page() {
  return <PickupPointsScreen />;
}
