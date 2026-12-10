"use client";

import { Suspense, useEffect } from "react";
import { usePrefs } from "@/lib/prefs";
import { Toaster } from "@/components/ui/toaster";
import { GooseRegistryProvider } from "@/components/goose/goose-registry";
import { EvolutionOverlay } from "@/components/goose/evolution-overlay";
import { ExpiryTicker } from "@/components/ui/expiry-ticker";
import { I18nRuntime } from "@/components/ui/i18n-runtime";

/** sync สวิตช์ "ลดการเคลื่อนไหว" ไปที่ <html data-reduce-motion> ให้ CSS ทั้งแอปรับรู้ */
function MotionPreferenceSync() {
  const { reduceMotion } = usePrefs();
  useEffect(() => {
    document.documentElement.dataset.reduceMotion = reduceMotion ? "true" : "false";
  }, [reduceMotion]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <GooseRegistryProvider>
      <MotionPreferenceSync />
      <I18nRuntime />
      <ExpiryTicker />
      {children}
      {/* ใช้ usePathname → ต้องอยู่ใน Suspense ไม่งั้นหน้าที่มี [id] build ไม่ผ่าน */}
      <Suspense fallback={null}>
        <EvolutionOverlay />
      </Suspense>
      <Toaster />
    </GooseRegistryProvider>
  );
}
