import type { Metadata } from "next";
import { PrivacyScreen } from "@/features/account/privacy-screen";

export const metadata: Metadata = { title: "นโยบายความเป็นส่วนตัว" };

export default function Page() {
  return <PrivacyScreen />;
}
