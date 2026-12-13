import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { CartFab } from "@/features/food/cart-fab";

/**
 * กรอบแอป: มือถือ 430px · iPad 720px · คอม 760px (หน้า flow) หรือ 1120px พร้อมแถบเมนูซ้าย (หน้าแท็บ) — ดู --frame-w ใน globals.css (D-134)
 */
export function MobileFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-cream md:bg-cream-deep">
      <div className={cn("relative mx-auto min-h-dvh w-full max-w-[var(--frame-w)] bg-cream pl-[var(--rail-w)] md:border-x md:border-line md:shadow-float", className)}>
        {children}
        <Suspense fallback={null}>
          <CartFab />
        </Suspense>
      </div>
    </div>
  );
}

/** แถบปุ่มหลักติดล่างสำหรับหน้า flow */
export function StickyAction({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("frame-fixed fixed bottom-0 z-30 border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur", className)}>
      {children}
    </div>
  );
}
