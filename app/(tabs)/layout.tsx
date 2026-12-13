import { Suspense } from "react";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { PageSkeleton } from "@/components/ui/skeleton";
import { RouteGate } from "@/components/ui/access";
import { TabShell } from "@/components/ui/tab-shell";

/** หน้าแท็บหลัก: มี bottom bar เม็ดยาวลอย */
export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <MobileFrame>
      <main id="main" className="app-content pb-nav">
        <Suspense fallback={<PageSkeleton />}>
          <RouteGate>{children}</RouteGate>
        </Suspense>
      </main>
      <TabShell />
    </MobileFrame>
  );
}
