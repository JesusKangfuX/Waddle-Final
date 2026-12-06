import type { Metadata } from "next";
import { AdminDisputesScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "ข้อพิพาท · Admin" };

export default function Page() {
  return <AdminDisputesScreen />;
}
