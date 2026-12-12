"use client";

import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { recordPath } from "@/lib/nav-history";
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

/** sync ธีม (สว่าง/มืด/ตามเครื่อง) ไปที่ <html class="dark"> และติดตามการเปลี่ยนธีมของเครื่องเมื่อเลือก "ตามเครื่อง" */
function ThemeSync() {
  const { theme } = usePrefs();
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      document.documentElement.style.colorScheme = dark ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  return null;
}

/** จำลำดับหน้าที่ผู้ใช้เปิดในแอป เพื่อให้ปุ่มย้อนกลับของ TopBar พาออกจากหน้านี้จริง ๆ */
function NavHistoryTracker() {
  const pathname = usePathname();
  useEffect(() => {
    recordPath(pathname);
  }, [pathname]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <GooseRegistryProvider>
      <MotionPreferenceSync />
      <ThemeSync />
      <I18nRuntime />
      <ExpiryTicker />
      {children}
      {/* ใช้ usePathname → ต้องอยู่ใน Suspense ไม่งั้นหน้าที่มี [id] build ไม่ผ่าน */}
      <Suspense fallback={null}>
        <NavHistoryTracker />
        <EvolutionOverlay />
      </Suspense>
      <Toaster />
    </GooseRegistryProvider>
  );
}
