import type { Metadata } from "next";
import { WalletScreen } from "@/features/ant/ant-screens";

export const metadata: Metadata = { title: "กระเป๋า DEMO" };

export default function Page() {
  return <WalletScreen />;
}
