import type { Metadata } from "next";
import { AntJobsScreen } from "@/features/ant/ant-screens";

export const metadata: Metadata = { title: "งานที่รับ" };

export default function Page() {
  return <AntJobsScreen />;
}
