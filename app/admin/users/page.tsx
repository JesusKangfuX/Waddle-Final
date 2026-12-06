import type { Metadata } from "next";
import { AdminUsersScreen } from "@/features/admin/admin-screens";

export const metadata: Metadata = { title: "ผู้ใช้ · Admin" };

export default function Page() {
  return <AdminUsersScreen />;
}
