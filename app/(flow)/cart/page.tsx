import type { Metadata } from "next";
import { CartScreen } from "@/features/food/cart-screen";

export const metadata: Metadata = { title: "ตะกร้า" };

export default function Page() {
  return <CartScreen />;
}
