"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Role } from "@/lib/data";
import { Goose, type GooseState } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** เคยดูแนะนำแอป 3 หน้าแล้วหรือยัง (ต่อเครื่อง) */
export const INTRO_KEY = "waddle-intro-v1";

const SLIDES: { role: Role; goose: GooseState; title: string; body: string; points: string[]; cta: string; kmuttOnly?: true }[] = [
  {
    role: "user",
    goose: "ordering",
    title: "สั่ง · ฝาก · จ้าง",
    body: "สั่งอาหารในมอ ฝากซื้อของ ส่งพัสดุ หรือจ้างฟรีแลนซ์ — จ่ายผ่านแอป ระบบถือเงินไว้จนได้ของ",
    points: ["ส่งถึงจุดนัดรับในมอ", "ตั้งค่าหิ้วเอง", "ระบบถือเงินไว้จนคุณได้ของ"],
    cta: "เริ่มจากสั่ง/ฝากงาน",
  },
  {
    role: "ant",
    goose: "delivering",
    title: "รับงาน หารายได้",
    body: "เดินผ่านร้านอยู่แล้ว? รับงานฝากซื้อ-ส่งของระหว่างทาง หรือเปิดบริการฟรีแลนซ์ตามสกิล",
    points: ["เลือกงานที่ทางผ่าน", "ได้เงินเมื่อคนฝากกดรับของ", "ถอนเงินได้ทุกเมื่อ"],
    cta: "เริ่มจากรับงาน",
    kmuttOnly: true,
  },
  {
    role: "shop",
    goose: "market",
    title: "ขายของ · เปิดร้าน",
    body: "ลงขายของมือสองในตลาดนักศึกษา หรือเปิดร้านของตัวเอง รับออเดอร์และจัดการสต็อกในแอปเดียว",
    points: ["ลงขายได้ในไม่กี่นาที", "ลูกค้าจ่ายก่อน ร้านเตรียมของ", "ดูยอดขายรายวัน"],
    cta: "เริ่มจากขายของ",
    kmuttOnly: true,
  },
];

/**
 * แนะนำแอป 3 หน้าสำหรับผู้ใช้ใหม่ (สั่ง / รับงาน / ขาย) — เลือกได้ว่าจะเริ่มที่โหมดไหน
 * บุคคลทั่วไปรับงาน/เปิดร้านไม่ได้ → หน้า 2–3 แสดงเป็นข้อมูล ไม่มีปุ่มเลือกโหมด
 */
export function IntroSlides({ kmutt, onDone }: { kmutt: boolean; onDone: (role: Role) => void }) {
  const [i, setI] = useState(0);
  const s = SLIDES[i];
  const locked = Boolean(s.kmuttOnly && !kmutt);
  const last = i === SLIDES.length - 1;

  return (
    <div className="flex min-h-dvh flex-col px-5 pb-[calc(20px+env(safe-area-inset-bottom))] pt-4">
      <div className="flex items-center justify-between">
        {/* ย้อนกลับหน้าก่อน (เดิมไปข้างหน้าได้อย่างเดียว · D-126) */}
        <Button variant="ghost" size="sm" onClick={() => setI(i - 1)} disabled={i === 0} aria-label="หน้าก่อน" className={cn(i === 0 && "invisible")}>
          <ChevronLeft aria-hidden /> ย้อนกลับ
        </Button>
        <div className="flex gap-1.5" aria-label={`หน้า ${i + 1} จาก ${SLIDES.length}`} role="img">
          {SLIDES.map((x, n) => (
            <span key={x.role} className={cn("h-2 rounded-full transition-all", n === i ? "w-6 bg-orange-500" : "w-2 bg-cream-deep")} />
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => onDone("user")}>
          ข้าม
        </Button>
      </div>

      <section aria-live="polite" className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
        <Goose state={s.goose} size={150} decorative />
        <h1 className="text-[28px] font-bold leading-9 text-ink">{s.title}</h1>
        {locked ? <Badge tone="sky">เฉพาะนักศึกษา มจธ.</Badge> : null}
        <p className="max-w-sm text-base text-ink-soft">{s.body}</p>
        <ul className="flex flex-col gap-1.5 text-sm text-ink">
          {s.points.map((p) => (
            <li key={p} className="flex items-center justify-center gap-2">
              <span aria-hidden className="size-1.5 rounded-full bg-orange-500" />
              {p}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col gap-2">
        {locked ? null : (
          <Button size="lg" onClick={() => onDone(s.role)}>
            {s.cta}
          </Button>
        )}
        {last ? (
          locked ? (
            <Button size="lg" onClick={() => onDone("user")}>
              เริ่มใช้งาน
            </Button>
          ) : null
        ) : (
          <Button size="lg" variant={locked ? "primary" : "secondary"} onClick={() => setI(i + 1)}>
            ไปต่อ <ChevronRight aria-hidden />
          </Button>
        )}
        <p className="text-center text-xs text-ink-muted">สลับโหมดได้ตลอดที่ ฉัน › ตั้งค่า</p>
      </div>
    </div>
  );
}
