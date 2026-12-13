import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { TopBar } from "@/components/ui/top-bar";

// P-16: ชื่อแท็บบอกว่าไม่พบหน้า (เดิมขึ้นแค่ "Waddle") · มีปุ่มย้อนกลับไปหน้าก่อน + หัวข้อหลัก (h1) ของหน้า
export const metadata: Metadata = { title: "ไม่พบหน้านี้" };

export default function NotFound() {
  return (
    <MobileFrame>
      <TopBar title="ไม่พบหน้านี้" backHref="/" />
      <main id="main" className="grid min-h-[calc(100dvh-4rem)] place-items-center">
        <EmptyState
          goose="error"
          gooseSize={180}
          title="หาหน้านี้ไม่เจอ"
          description="ลิงก์อาจผิด หรือหน้านี้ถูกย้ายไปแล้ว"
          action={
            <Button asChild>
              <Link href="/">กลับหน้าแรก</Link>
            </Button>
          }
        />
      </main>
    </MobileFrame>
  );
}
