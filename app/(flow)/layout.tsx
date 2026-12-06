import { Suspense } from "react";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RouteGate } from "@/components/ui/access";

/** หน้า flow (เมนู ตะกร้า ฟอร์ม แชท): ไม่มี bottom bar ใช้ปุ่มหลักติดล่างแทน */
export default function FlowLayout({ children }: LayoutProps<"/">) {
  return (
    <MobileFrame>
      <main id="main"><Suspense fallback={<PageSkeleton />}>
          <RouteGate>{children}</RouteGate>
        </Suspense></main>
    </MobileFrame>
  );
}
