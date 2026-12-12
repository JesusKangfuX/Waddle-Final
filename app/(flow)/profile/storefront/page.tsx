import type { Metadata } from "next";
import { StorefrontEditScreen } from "@/features/profile/storefront";

export const metadata: Metadata = { title: "แก้ไขโปรไฟล์" };

export default function Page() {
  return <StorefrontEditScreen />;
}
