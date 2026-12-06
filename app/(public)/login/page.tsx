import type { Metadata } from "next";
import { LoginScreen } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function Page() {
  return <LoginScreen />;
}
