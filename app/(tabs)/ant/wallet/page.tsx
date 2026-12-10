import type { Metadata } from "next";
import { WorkWalletScreen } from "@/features/provider/work-wallet";

export const metadata: Metadata = { title: "รายได้" };

export default function Page() {
  return <WorkWalletScreen />;
}
