import type { Metadata } from "next";
import { AdminDashboardScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "Admin" };

export default function Page() {
  return <AdminDashboardScreen />;
}
