import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * แบรนด์จริงที่มีใน มจธ. — โลโก้ที่ผู้ใช้ให้มา อยู่ที่ public/brand/logos/<ชื่อ>.png
 * ยังไม่มีไฟล์ = แสดงตัวย่อพื้นสีแบรนด์แทน (ไม่ดึงโลโก้จากเน็ตเอง เพราะเป็นเครื่องหมายการค้า)
 */
export type Brand = {
  key: string;
  name: string;
  href: string;
  mark: string;
  bg: string;
  fg: string;
  logo?: string;
  /** สีพื้นกรอบ (โลโก้ที่มีพื้นทึบ ให้กลืนกับกรอบ) */ tile?: string;
  /** ระยะขอบรอบโลโก้ในกรอบ (ค่าเริ่มต้น p-0.5 เมื่อมี tile) */ pad?: string;
};

export const BRANDS: Brand[] = [
  { key: "amazon", name: "Café Amazon", href: "/food/st-c-amz", mark: "Amazon", bg: "bg-[#1f5b34]", fg: "text-[#ffc20e]", logo: "/brand/logos/amazon.png", tile: "bg-[#004b1c]" },
  { key: "sbux", name: "Starbucks", href: "/food/st-c-sbux", mark: "SB", bg: "bg-[#00704a]", fg: "text-white", logo: "/brand/logos/starbucks.png" },
  { key: "kamu", name: "KAMU KAMU", href: "/food/st-c-kamu", mark: "KAMU", bg: "bg-[#e8a317]", fg: "text-white", logo: "/brand/stores/kamu-logo.webp" },
  { key: "cocotime", name: "COCOTIME", href: "/food/mh-actual-s6-27", mark: "COCO", bg: "bg-[#6b3b1e]", fg: "text-white", logo: "/brand/logos/cocotime.png" },
  {
    key: "loongnoom",
    name: "ลุงหนุ่ม Square",
    href: "/food/mh-loongnoom-square",
    mark: "ลุงหนุ่ม",
    bg: "bg-black",
    fg: "text-white",
    logo: "/brand/stores/loongnoom-logo.webp",
    tile: "bg-white",
    pad: "p-2.5",
  },
  { key: "pomp", name: "พี่ป้อม", href: "/food/mh-actual-n19-24", mark: "พี่ป้อม", bg: "bg-orange-500", fg: "text-white", logo: "/brand/stores/pomp-logo.webp", tile: "bg-white", pad: "p-2.5" },
  { key: "peemee", name: "ร้านพี่หมี", href: "/food/mh-cb1-02", mark: "พี่หมี", bg: "bg-[#6b3b1e]", fg: "text-white", logo: "/brand/stores/peemee-logo.webp", tile: "bg-[#f4eddc]", pad: "p-2.5" },
  { key: "dino", name: "Dino Papa", href: "/food/mh-kfc-18", mark: "DINO", bg: "bg-[#2e7d32]", fg: "text-white", logo: "/brand/logos/dino-papa.png" },
];

export function BrandTile({ brand, className }: { brand: Brand; className?: string }) {
  return (
    <Link href={brand.href} className={cn("group flex w-[76px] shrink-0 flex-col items-center gap-1.5 outline-none", className)}>
      <span
        className={cn(
          "press grid size-[68px] place-items-center overflow-hidden rounded-2xl shadow-soft group-focus-visible:ring-4 group-focus-visible:ring-orange-500/30",
          brand.logo ? (brand.tile ?? "bg-white") : brand.bg,
        )}
      >
        {brand.logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- โลโก้แบรนด์ที่ทีมใส่เอง (public/brand/logos)
          <img loading="lazy" decoding="async" src={brand.logo} alt="" className={cn("size-full object-contain", brand.tile ? (brand.pad ?? "p-0.5") : "p-1.5")} />
        ) : (
          <span className={cn("px-1 text-center text-sm font-extrabold leading-none tracking-tight", brand.fg)}>{brand.mark}</span>
        )}
      </span>
      <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{brand.name}</span>
    </Link>
  );
}

export function BrandRow() {
  return (
    <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1" aria-label="แบรนด์ในมอ">
      {BRANDS.map((b) => (
        <li key={b.key}>
          <BrandTile brand={b} />
        </li>
      ))}
    </ul>
  );
}
