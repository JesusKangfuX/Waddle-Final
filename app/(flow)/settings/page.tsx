import type { Metadata } from "next";
import { SettingsScreen } from "@/features/profile/profile-screens";

export const metadata: Metadata = { title: "ตั้งค่า" };

export default function Page() {
  return <SettingsScreen />;
}
