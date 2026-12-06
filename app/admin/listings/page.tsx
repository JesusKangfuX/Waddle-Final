import type { Metadata } from "next";
import { AdminListingsScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "ประกาศ · Admin" };

export default function Page() {
  return <AdminListingsScreen />;
}
