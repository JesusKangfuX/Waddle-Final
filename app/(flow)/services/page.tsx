import type { Metadata } from "next";
import { ServicesScreen } from "@/features/home/services-screen";

export const metadata: Metadata = { title: "บริการทั้งหมด" };

export default function Page() {
  return <ServicesScreen />;
}
