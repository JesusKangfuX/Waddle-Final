import type { Metadata } from "next";
import { AntHomeScreen } from "@/features/ant/ant-screens";

export const metadata: Metadata = { title: "งานรอบตัว" };

export default function Page() {
  return <AntHomeScreen />;
}
