import type { Metadata } from "next";
import { FoodListScreen } from "@/features/food/food-list-screen";

export const metadata: Metadata = { title: "ฝากซื้ออาหาร" };

export default function Page() {
  return <FoodListScreen />;
}
