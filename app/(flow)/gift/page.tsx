import type { Metadata } from "next";
import { GiftScreen } from "@/features/gift/gift-screen";

export const metadata: Metadata = { title: "ฝากของให้เพื่อน" };

export default function Page() {
  return <GiftScreen />;
}
