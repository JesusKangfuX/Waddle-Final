import type { Metadata } from "next";
import { FollowersScreen } from "@/features/profile/storefront";

export const metadata: Metadata = { title: "ฐานลูกค้า" };

export default function Page() {
  return <FollowersScreen />;
}
