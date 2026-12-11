"use client";

import Link from "next/link";
import { Lock, ShieldCheck } from "lucide-react";
import { campusEmoji, campusOf } from "@/lib/campus";
import { ArtIcon } from "@/components/ui/art-icon";
import { ArtGlyph } from "@/components/ui/task-art";
import { data, useQuery, type RequestCategory } from "@/lib/data";
import { serviceFor } from "@/lib/services";
import { ALL_SKILLS, SKILL_CATEGORIES } from "@/lib/skills";
import { toast } from "@/lib/toast";
import { useCapabilities } from "@/components/ui/access";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { TopBar } from "@/components/ui/top-bar";
import { PostJobHint, SkillIcon } from "@/features/freelance/freelance-bits";

/** label = ชื่อบนกระเบื้อง (ชุดเดียวกับหน้าแรก) · name = ชื่อเต็มสำหรับโปรแกรมอ่านหน้าจอ */
type Tile = { key: string; label: string; name: string; emoji: string; href?: string; pick?: RequestCategory };

/** งานในมอทั้งหมดในกริดเดียว — ผู้ใช้คิดว่า "อยากได้อะไร" ไม่ต้องรู้ว่าแต่ละแบบใช้กลไกต่างกัน (กลไกอธิบายในฟอร์ม) */
function campusTiles(): Tile[] {
  const base = (k: string) => {
    const s = campusOf(k);
    return { key: k, label: s?.short ?? k, name: s?.label ?? k, emoji: campusEmoji(k) };
  };
  const svc = (k: "food" | "parcel" | "gift" | "laundry" | "library"): Tile => ({ ...base(k), href: serviceFor(k).href });
  const req = (k: RequestCategory): Tile => ({ ...base(k), pick: k });
  return [svc("food"), svc("parcel"), req("buy"), req("deliver"), req("print"), req("carry"), req("queue"), svc("laundry"), svc("gift"), svc("library"), req("borrow"), req("other")];
}

function PickTile({ tile, onPick }: { tile: Tile; onPick: (c: RequestCategory) => void }) {
  const body = (
    <>
      <span className="press grid size-14 place-items-center group-active:scale-95">
        <ArtIcon emoji={tile.emoji} />
      </span>
      <span className="text-center text-xs font-medium leading-tight text-ink-soft">{tile.label}</span>
    </>
  );
  const cls = "group flex w-full flex-col items-center gap-1.5 rounded-2xl py-1 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30";
  if (tile.href)
    return (
      <Link href={tile.href} aria-label={tile.name} className={cls}>
        {body}
      </Link>
    );
  return (
    <button type="button" aria-label={tile.name} className={cls} onClick={() => tile.pick && onPick(tile.pick)}>
      {body}
    </button>
  );
}

const MORE: { href: string; label: string; emoji: string }[] = [
  { href: "/market", label: "ตลาดนักศึกษา", emoji: "🛍️" },
  { href: "/lost-found", label: "ของหาย/เจอของ", emoji: "🔍" },
  { href: "/activities", label: "หาเพื่อนทำกิจกรรม", emoji: "🤝" },
];

/**
 * หน้า "จ้าง/ฝาก" (ปุ่ม + กลางเมนู) — ที่เดียวสำหรับเริ่มงานใหม่ทุกแบบ
 * จ้างฟรีแลนซ์ (โพสต์งาน หรือเลือกหมวด) มาก่อน → ฝากงานในมอ (งานด่วน) → อื่น ๆ ในมอ (D-081)
 */
export function ErrandPicker({ onPick }: { onPick: (c: RequestCategory) => void }) {
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { caps, known, guest } = useCapabilities();
  // บุคคลทั่วไป: งานในมอ/ตลาด = เฉพาะคน มจธ. → แสดงแบบล็อกพร้อมเหตุผล แทนตารางที่กดแล้วไปไม่ถึง
  const outsider = known && !guest && !caps.isKmutt;

  const campusLocked = (
    <section aria-labelledby="pick-campus" className="flex flex-col gap-3">
      <h2 id="pick-campus" className="text-lg font-semibold text-ink">
        ฝากงานในมอ
      </h2>
      <div className="flex items-start gap-3 rounded-[24px] bg-white p-4 shadow-soft">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-cream-deep text-ink-soft">
          <Lock className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 text-sm">
          <span className="block font-semibold text-ink">งานในมอใช้ได้เฉพาะคน มจธ.</span>
          <span className="block text-ink-muted">ฝากซื้อ ส่งของ ปริ้นงาน สั่งอาหาร และตลาดนักศึกษา สำหรับนักศึกษา/บุคลากร มจธ. · คุณจ้างฟรีแลนซ์ได้ทุกหมวดด้านบน</span>
        </span>
      </div>
    </section>
  );

  const campus = (
    <section aria-labelledby="pick-campus" className="flex flex-col gap-3">
      <div>
        <h2 id="pick-campus" className="text-lg font-semibold text-ink">
          ฝากงานในมอ
        </h2>
        <p className="text-sm text-ink-muted">ตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน หรือให้คนรับงานเสนอราคา</p>
      </div>
      <ul className="grid grid-cols-4 gap-x-1 gap-y-3 rounded-[24px] bg-white px-2 py-3 shadow-soft">
        {campusTiles().map((t) => (
          <li key={t.key}>
            <PickTile tile={t} onPick={onPick} />
          </li>
        ))}
      </ul>
      <p className="-mt-1 truncate px-1 text-xs text-ink-muted">ขอยืมของ: ประกาศแล้วให้คนเสนอราคา</p>
      <PickupPointPicker
        id="home-deliver-to"
        label="ส่งที่ (จุดนัดรับของคุณ)"
        value={cart?.pickupPointId ?? "pp-lecture"}
        onChange={(id) => {
          void data.setCartPickup(id);
          const name = points?.find((p) => p.id === id)?.name;
          if (name) toast(`ส่งที่ “${name}” แล้ว`, "success");
        }}
      />
    </section>
  );

  const freelance = (
    <section aria-labelledby="pick-freelance" className="flex flex-col gap-3">
      <div>
        <h2 id="pick-freelance" className="text-lg font-semibold text-ink">
          จ้างฟรีแลนซ์
        </h2>
        <p className="text-sm text-ink-muted">เลือกคนจากผลงาน ตกลงราคาก่อน</p>
      </div>
      <ul className="grid grid-cols-5 gap-x-1 gap-y-3 rounded-[24px] bg-white px-2 py-3 shadow-soft">
        {SKILL_CATEGORIES.map((s) => (
          <li key={s.key}>
            <SkillIcon skill={s} href={`/freelance/category/${s.key}`} />
          </li>
        ))}
        <li>
          <SkillIcon skill={ALL_SKILLS} href="/freelance" />
        </li>
      </ul>
      <PostJobHint />
    </section>
  );

  return (
    <>
      <TopBar title={outsider ? "อยากจ้างทำอะไรดี?" : "จ้างหรือฝากอะไรดี?"} backHref="/" />
      <div className="flex flex-col gap-7 px-4 pb-10 pt-1">
        {/* จ้างฟรีแลนซ์ก่อน แล้วจึงฝากงานในมอ (D-081 ย้อน D-069) */}
        {freelance}
        {outsider ? campusLocked : campus}

        {outsider ? null : (
          <section aria-labelledby="pick-more" className="flex flex-col gap-2">
            <h2 id="pick-more" className="text-sm font-semibold text-ink-muted">
              อื่น ๆ ในมอ
            </h2>
            <ul className="flex flex-wrap gap-2">
              {MORE.map((m) => (
                <li key={m.href}>
                  <Link href={m.href} className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-medium text-ink shadow-soft">
                    <ArtGlyph emoji={m.emoji} />
                    {m.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-grass-700" aria-hidden />
          ทุกโพสต์ถูกคัดกรองอัตโนมัติทันที (คำหยาบ เนื้อหาทางเพศ หาคู่ ขายบริการ สินค้าต้องห้าม ทุจริตการศึกษา) ไม่ต้องรอแอดมิน
        </p>
      </div>
    </>
  );
}
