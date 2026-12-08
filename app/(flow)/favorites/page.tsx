import type { Metadata } from "next";
import { FavoritesScreen } from "@/features/food/favorites-screen";

export const metadata: Metadata = { title: "ที่ชื่นชอบ" };

export default function Page() {
  return <FavoritesScreen />;
}
