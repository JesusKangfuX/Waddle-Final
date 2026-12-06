import type { Metadata } from "next";
import { BlockedScreen } from "@/features/profile/profile-screens";

export const metadata: Metadata = { title: "ผู้ใช้ที่บล็อก" };

export default function Page() {
  return <BlockedScreen />;
}
