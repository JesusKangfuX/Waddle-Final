import { Suspense } from "react";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RouteGate } from "@/components/ui/access";
import { FlowRail } from "@/components/ui/tab-shell";

/** หน้า flow (เมนู ตะกร้า ฟอร์ม แชท): ไม่มี bottom bar ใช้ปุ่มหลักติดล่างแทน */
export default function FlowLayout({ children }: LayoutProps<"/">) {
  return (
    <MobileFrame>
      {/* data-flow = บนคอมเนื้อหากว้างสุด 1040px อยู่กลาง (globals.css) · FlowRail = แถบเมนูซ้ายบนคอม (D-135) */}
      <main id="main" data-flow className="app-content">
        <Suspense fallback={<PageSkeleton />}>
          <RouteGate>{children}</RouteGate>
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <FlowRail />
      </Suspense>
    </MobileFrame>
  );
}
