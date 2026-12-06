import type { Metadata } from "next";
import { WelcomeScreen } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "ยินดีต้อนรับ" };

export default function Page() {
  return <WelcomeScreen />;
}
