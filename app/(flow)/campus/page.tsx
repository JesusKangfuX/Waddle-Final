import type { Metadata } from "next";
import { CampusScreen } from "@/features/home/campus-screen";

export const metadata: Metadata = { title: "ฝากงานด่วนในมอ" };

export default function Page() {
  return <CampusScreen />;
}
