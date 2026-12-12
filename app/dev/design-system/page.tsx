import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DesignSystemScreen } from "./design-system-screen";

export const metadata: Metadata = { title: "Design system" };

export default function Page() {
  // B-34: หน้าทีมพัฒนา — เว็บจริงไม่เปิดให้คนทั่วไป (เปิดได้ด้วย NEXT_PUBLIC_DEV_PAGES=1)
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_DEV_PAGES !== "1") notFound();
  return <DesignSystemScreen />;
}
