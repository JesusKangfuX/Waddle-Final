import type { Metadata } from "next";
import { ProfileScreen } from "@/features/profile/profile-screens";

export const metadata: Metadata = { title: "ฉัน" };

export default function Page() {
  return <ProfileScreen />;
}
