import type { Metadata } from "next";
import { SafetyScreen } from "@/features/safety/safety-screens";

export const metadata: Metadata = { title: "ศูนย์ความปลอดภัย" };

export default function Page() {
  return <SafetyScreen />;
}
