import type { Metadata } from "next";
import { LaundryScreen } from "@/features/laundry/laundry-screen";

export const metadata: Metadata = { title: "ฝากซักผ้า" };

export default function Page() {
  return <LaundryScreen />;
}
