import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MobileFrame } from "@/components/ui/mobile-frame";

export default function NotFound() {
  return (
    <MobileFrame>
      <main id="main" className="grid min-h-dvh place-items-center">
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
