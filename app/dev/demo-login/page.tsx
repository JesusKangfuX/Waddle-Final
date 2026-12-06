import type { Metadata } from "next";
import { DemoLogin } from "./demo-login";

export const metadata: Metadata = { title: "เข้าบัญชีตัวอย่าง" };

export default function Page() {
  return <DemoLogin />;
}
