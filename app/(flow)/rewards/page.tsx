import type { Metadata } from "next";
import { RewardsScreen } from "@/features/rewards/rewards-screen";

export const metadata: Metadata = { title: "เหรียญ Waddle" };

export default function Page() {
  return <RewardsScreen />;
}
