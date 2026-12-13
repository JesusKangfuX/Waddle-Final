import Link from "next/link";
import { ArtIcon } from "@/components/ui/art-icon";
import { KeepWords } from "@/components/ui/keep-words";
import { cn } from "@/lib/utils";

export type HomeService = { key: string; title: string; sub: string; tag?: string; emoji: string; href: string; tone: "orange" | "sky" | "grass" | "sun" | "pink" | "ink" };

/** บริการหลัก 6 อย่างของ Waddle (D-114) — Food · ร้านค้า · ตลาดนักศึกษา · ฝากงานในมอ · จ้างฟรีแลนซ์ · อื่น ๆ */
export const HOME_SERVICES: HomeService[] = [
  { key: "food", title: "อาหาร", sub: "สั่งอาหารในมอ", emoji: "🍜", href: "/food", tone: "orange" },
  { key: "activities", title: "หาเพื่อนทำกิจกรรม", sub: "ค่าย แข่งขัน กีฬา", emoji: "🏆", href: "/activities", tone: "sun" },
  { key: "market", title: "ตลาดนักศึกษา", sub: "ขนม ของมือสอง", emoji: "🛍", href: "/market", tone: "pink" },
  { key: "campus", title: "ฝากงานด่วน", sub: "ซื้อของ ส่งของ ปริ้นงาน", emoji: "🛵", href: "/campus", tone: "sky" },
  { key: "freelance", title: "จ้างฟรีแลนซ์", sub: "ดีไซน์ โค้ด ถ่ายรูป", emoji: "💼", href: "/freelance", tone: "grass" },
  { key: "other", title: "อื่น ๆ", sub: "รวมบริการทั้งหมด", emoji: "✨", href: "/services", tone: "ink" },
];

const TAG_TONE: Record<HomeService["tone"], string> = {
  orange: "bg-orange-50 text-orange-700",
  sky: "bg-sky-100 text-sky-700",
  grass: "bg-grass-100 text-grass-700",
  sun: "bg-sun-100 text-sun-700",
  pink: "bg-pink-100 text-pink-600",
  ink: "bg-cream-deep text-ink-soft",
};

export function ServiceGrid({ services = HOME_SERVICES }: { services?: HomeService[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 px-4 md:grid-cols-3 xl:grid-cols-6" aria-label="บริการ">
      {services.map((s) => (
        <li key={s.key} id={`home-${s.key}`} className={s.key === "other" ? "h-full" : undefined}>
          <Link
            href={s.href}
            className={cn("press relative flex min-h-[104px] flex-col justify-between overflow-hidden rounded-[22px] bg-white p-3.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", s.key === "other" && "h-full min-h-[112px]")}
          >
            <span className={cn("relative z-10 flex flex-col gap-0.5")}>
              <span className="text-[17px] font-semibold leading-tight tracking-tight text-ink">{s.title}</span>
              <span className="block max-w-[62%] text-xs leading-snug text-ink-muted"><KeepWords text={s.sub} /></span>
            </span>
            {s.tag ? <span className={cn("relative z-10 mt-2 w-fit rounded-md px-1.5 py-0.5 text-[11px] font-semibold", TAG_TONE[s.tone])}>{s.tag}</span> : null}
            <ArtIcon emoji={s.emoji} className={s.key === "other" ? "absolute bottom-2 right-2.5 size-[52px] drop-shadow-[0_5px_6px_rgba(31,42,74,0.18)]" : "absolute -bottom-2 -right-2 size-[60px] opacity-95"} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
