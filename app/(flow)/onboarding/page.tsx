import type { Metadata } from "next";
import { OnboardingScreen } from "@/features/auth/auth-screens";

export const metadata: Metadata = { title: "ตั้งค่าบัญชี" };

export default function Page() {
  return <OnboardingScreen />;
}
