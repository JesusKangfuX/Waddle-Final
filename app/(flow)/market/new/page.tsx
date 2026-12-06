import type { Metadata } from "next";
import { NewListingScreen } from "@/features/market/market-screens";

export const metadata: Metadata = { title: "ลงขายของ" };

export default function Page() {
  return <NewListingScreen />;
}
