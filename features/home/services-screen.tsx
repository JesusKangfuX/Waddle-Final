"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Lock, Search } from "lucide-react";
import { useCapabilities } from "@/components/ui/access";
import { CAMPUS_SERVICES } from "@/lib/campus";
import { ArtIcon } from "@/components/ui/art-icon";
import { Input } from "@/components/ui/field";
import { TopBar } from "@/components/ui/top-bar";

/** kmutt = ใช้ได้เฉพาะคน มจธ. (เปิดร้าน/รับงาน · คนนอกเห็นไอคอนล็อก แทนที่จะกดแล้วเจอกำแพง · B-63) · ฝากงาน/สั่งอาหาร/ตลาด/กิจกรรม ใช้ได้ทุกคน (D-133) */
type Entry = { href: string; title: string; hint: string; emoji: string; kmutt?: boolean };
type Group = { id: string; title: string; items: Entry[] };

/** บริการฝากงานด่วนที่ "ไม่ซ้ำ" กัน — docs/books ใช้ฟอร์มเดียวกับส่งของ/ซื้อของ จึงไม่แยกซ้ำในหน้ารวม และ food อยู่กลุ่มอาหารแล้ว */
const ERRAND_KEYS = ["parcel", "buy", "print", "deliver", "carry", "queue", "borrow", "laundry", "gift", "library", "other"];
const errands: Entry[] = ERRAND_KEYS.flatMap((k) => CAMPUS_SERVICES.filter((s) => s.key === k)).map((s) => ({ href: s.href, title: s.short, hint: s.hint, emoji: s.emoji }));

/** “อื่น ๆ” = ที่รวมบริการทั้งหมดของ Waddle แบ่งตามกลุ่ม (ไม่มีรายการซ้ำ — ทุกช่องพาไปคนละที่) */
const GROUPS: Group[] = [
  {
    id: "food-market",
    title: "อาหารและตลาด",
    items: [
      { href: "/food", title: "สั่งอาหารในมอ", hint: "หอหญิง หอชาย KFC ร้านแบรนด์", emoji: "🍜" },
      { href: "/market", title: "ตลาดนักศึกษา", hint: "ขนม ของทำมือ ของมือสอง", emoji: "🛍" },
      { href: "/shop/new", title: "เปิดร้านขายของ", hint: "ขายของในตลาดนักศึกษา", emoji: "🛒", kmutt: true },
      { href: "/shop/manage", title: "ร้านของฉัน", hint: "เปิดร้าน จัดเมนู รับออเดอร์", emoji: "🏪", kmutt: true },
      { href: "/favorites", title: "รายการโปรด", hint: "ร้านและเมนูที่กดใจไว้", emoji: "⭐" },
    ],
  },
  { id: "errands", title: "ฝากงานด่วนในมอ", items: errands },
  {
    id: "freelance-activity",
    title: "ฟรีแลนซ์และกิจกรรม",
    items: [
      { href: "/freelance", title: "จ้างฟรีแลนซ์", hint: "ดีไซน์ โค้ด ถ่ายรูป", emoji: "💼" },
      { href: "/freelance/post", title: "โพสต์หางาน", hint: "บอกงานที่อยากจ้าง รอคนเสนอ", emoji: "📣" },
      { href: "/activities", title: "หาเพื่อนทำกิจกรรม", hint: "ค่าย แข่งขัน กีฬา อ่านหนังสือ", emoji: "🎉" },
      { href: "/activities/new", title: "สร้างกิจกรรม", hint: "ชวนเพื่อน เปิดแชทกลุ่มให้อัตโนมัติ", emoji: "🤝" },
    ],
  },
  {
    id: "mine",
    title: "งานและบัญชีของฉัน",
    items: [
      { href: "/tasks", title: "งานของฉัน", hint: "ติดตามงานที่ฝากและออเดอร์", emoji: "📋" },
      { href: "/ant/jobs", title: "รายการปัจจุบัน", hint: "งานที่รับไว้และกำลังทำอยู่", emoji: "🛵", kmutt: true },
      { href: "/finance", title: "การเงิน", hint: "กระเป๋าเงิน เติมเงิน ประวัติ", emoji: "🧾" },
      { href: "/chat", title: "แชท", hint: "คุยกับร้าน คนรับงาน และกลุ่มกิจกรรม", emoji: "💬" },
    ],
  },
];

export function ServicesScreen() {
  const [query, setQuery] = useState("");
  const { caps, known, guest } = useCapabilities();
  const outsider = known && !guest && !caps.isKmutt;
  const q = useDeferredValue(query).trim().toLowerCase();
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !q || `${i.title} ${i.hint} ${g.title}`.toLowerCase().includes(q)) })).filter((g) => g.items.length > 0);
  return (
    <>
      <TopBar title="บริการทั้งหมด" subtitle="ทุกอย่างที่ทำได้ใน Waddle" backHref="/" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        <label className="relative block">
          <span className="sr-only">ค้นหาบริการ</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink" aria-hidden />
          <Input
            id="services-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="หาบริการ เช่น ปริ้นงาน พัสดุ กิจกรรม…"
            className="rounded-2xl border-ink/5 pl-12 shadow-soft"
          />
        </label>
        {groups.length === 0 ? <p className="py-8 text-center text-ink-muted">ไม่พบบริการที่ค้นหา ลองคำอื่นดู</p> : null}
        {groups.map((g) => (
          <section key={g.id} aria-labelledby={`sv-${g.id}`} className="flex flex-col gap-2">
            <h2 id={`sv-${g.id}`} className="text-lg font-semibold text-ink">
              {g.title}
            </h2>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {g.items.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className="press flex h-full items-center gap-3 rounded-[22px] bg-white p-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                    <span className="relative shrink-0">
                      <ArtIcon emoji={s.emoji} className={s.kmutt && outsider ? "size-10 opacity-50" : "size-10"} />
                      {s.kmutt && outsider ? (
                        <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-ink text-white">
                          <Lock className="size-3" aria-label="เฉพาะคน มจธ." />
                        </span>
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold leading-tight text-ink">{s.title}</span>
                      <span className="line-clamp-2 text-xs text-ink-muted">{s.kmutt && outsider ? "เฉพาะคน มจธ." : s.hint}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
