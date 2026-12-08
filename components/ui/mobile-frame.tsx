import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { CartFab } from "@/features/food/cart-fab";

/**
 * คอลัมน์มือถือ (max 430px) — บนเดสก์ท็อปจัดกลางบนพื้นฟ้าอ่อนลายจุด
 */
export function MobileFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-dvh bg-cream md:bg-cream-deep">
      <div
        className={cn(
          "relative mx-auto min-h-dvh w-full max-w-[430px] bg-cream md:border-x md:border-line md:shadow-float",
          className,
        )}
      >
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
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[430px] border-t border-line bg-white/95 px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}
