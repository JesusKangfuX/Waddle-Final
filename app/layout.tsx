import type { Metadata, Viewport } from "next";
import { Mali, Prompt } from "next/font/google";
import { Providers } from "@/components/ui/providers";
import "./globals.css";

/** ฟอนต์หลัก: Prompt (เรขาคณิตกลม ๆ เข้าคู่กับ Poppins) — ไทย+อังกฤษ */
const prompt = Prompt({
  variable: "--font-prompt",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const mali = Mali({
  variable: "--font-mali",
  subsets: ["thai", "latin"],
  weight: ["600", "700"],
  display: "swap",
});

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
  themeColor: "#faf7f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${prompt.variable} ${mali.variable} h-full`}>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
