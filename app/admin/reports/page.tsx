import type { Metadata } from "next";
import { AdminReportsScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "รายงาน · Admin" };

export default function Page() {
  return <AdminReportsScreen />;
}
