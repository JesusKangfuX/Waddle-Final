import type { Metadata } from "next";
import { StorefrontEditScreen } from "@/features/profile/storefront";

export const metadata: Metadata = { title: "จัดหน้าร้าน" };

export default function Page() {
  return <StorefrontEditScreen />;
}
