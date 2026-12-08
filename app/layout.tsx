import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/ui/providers";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Waddle",
    template: "%s · Waddle",
  },
  description: "ฝากส่ง ฝากซื้อ ฝากทำธุระ ในรั้ว มจธ. บางมด — โครงงานรายวิชา (DEMO)",
  applicationName: "Waddle",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f7f7f9",
};

/**
 * ภาษาอังกฤษ (D-110): อ่านค่าที่เลือกไว้ก่อนหน้าแสดง → ซ่อนหน้าไว้จนตัวแปลทำรอบแรกเสร็จ (กันเห็นภาษาไทยแวบ)
 * ซ่อนนานสุด 2 วินาทีเผื่อสคริปต์โหลดไม่ขึ้น · ตัวแปลอยู่ที่ components/ui/i18n-runtime.tsx
 */
const LANG_BOOT = `try{var p=JSON.parse(localStorage.getItem("modhiw-prefs-v1")||"{}");if(p.lang!=="th"){var h=document.documentElement;h.lang="en";h.setAttribute("data-i18n","pending");setTimeout(function(){h.removeAttribute("data-i18n")},2000)}}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
