import type { Metadata } from "next";
import { FinanceScreen } from "@/features/finance/finance-screen";

export const metadata: Metadata = { title: "การเงิน" };

export default function Page() {
  return <FinanceScreen />;
}
