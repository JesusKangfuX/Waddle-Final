import type { Metadata } from "next";
import { RoundsScreen } from "@/features/food/rounds-screen";

export const metadata: Metadata = { title: "สั่งรวมรอบ" };

export default function Page() {
  return <RoundsScreen />;
}
