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
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f9" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1322" },
  ],
};

/**
 * ภาษาอังกฤษ (D-110): อ่านค่าที่เลือกไว้ก่อนหน้าแสดง → ซ่อนหน้าไว้จนตัวแปลทำรอบแรกเสร็จ (กันเห็นภาษาไทยแวบ)
 * ซ่อนนานสุด 3 วินาทีเผื่อสคริปต์โหลดไม่ขึ้น · ตัวแปลอยู่ที่ components/ui/i18n-runtime.tsx
 */
const LANG_BOOT = `try{var p=JSON.parse(localStorage.getItem("modhiw-prefs-v1")||"{}");if(p.lang!=="th"){var h=document.documentElement;h.lang="en";h.setAttribute("data-i18n","pending");setTimeout(function(){h.removeAttribute("data-i18n")},3000)}}catch(e){}`;

/** ธีมมืด: ใส่ class "dark" ที่ <html> ก่อนวาดหน้า ตามค่าที่เลือก (system = ตามเครื่อง) · sync ต่อที่ components/ui/providers.tsx */
const THEME_BOOT = `try{var t=(JSON.parse(localStorage.getItem("modhiw-prefs-v1")||"{}").theme)||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);document.documentElement.style.colorScheme=d?"dark":"light"}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
