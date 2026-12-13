"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Clapperboard, Gift, Percent, Ticket, Truck } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { shortDate } from "@/lib/format";
import { AD_DAILY_MAX, AD_REWARD, AD_SECONDS, CHECKIN_REWARDS, COUPON_DAYS, REWARD_SHOP } from "@/lib/rewards";
import type { QuestView } from "@/lib/data/types";
import { useCapabilities } from "@/components/ui/access";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { Coin } from "@/features/rewards/coin";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("en-US");

/** หน้าเหรียญ Waddle: เช็กอิน · ดูโฆษณา · ภารกิจรายวัน → แลกคูปองส่วนลด/ส่งฟรี (DEMO) */
export function RewardsScreen() {
  const { data: r } = useQuery("rewards", () => data.getRewards());
  const checkIn = useMutation(data.checkIn);
  const claim = useMutation(data.claimQuest);
  const redeem = useMutation(data.redeemCoupon);
  const [ad, setAd] = useState(false);
  const [now] = useState(() => Date.now());
  const shopRef = useRef<HTMLElement>(null);
  const { caps, known, guest } = useCapabilities();
  // ลงขายได้เฉพาะคน มจธ. ที่ยืนยันบัตรแล้ว → คนที่ลงขายไม่ได้ไม่ต้องเห็นภารกิจลงขาย (ฝากงาน/สั่งของ และรีวิว ทำได้ทุกคน · D-133)
  const cannotSell = known && !guest && !caps.canSell;
  if (!r) return <PageSkeleton />;

  const doCheckIn = async () => {
    const res = await checkIn.mutate();
    if (res.ok) toast(`เช็กอินแล้ว ได้ ${res.value} เหรียญ`, "success");
  };

  return (
    <>
      <TopBar title="เหรียญ Waddle" subtitle="ทำภารกิจ สะสมเหรียญ แลกส่วนลดหรือส่งฟรี" />
      <div className="flex flex-col gap-4 px-4 pb-10">
        {/* ยอดเหรียญ */}
        <section aria-label="เหรียญของคุณ" className="flex items-center gap-3 rounded-[24px] bg-gradient-to-br from-sun-300 to-orange-100 p-4 shadow-soft">
          <Coin className="size-12 text-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-sun-700">เหรียญของคุณ</p>
            <p className="text-4xl font-extrabold tabular-nums text-ink">{num(r.coins)}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => shopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            แลกรับ
          </Button>
        </section>
        <p className="-mt-2 px-1 text-xs text-ink-muted">เหรียญใช้แลกคูปองในแอปเท่านั้น (DEMO) · ไม่ใช่เงินจริงและแลกเป็นเงินสดไม่ได้</p>

        {/* ภารกิจประจำวัน */}
        <section aria-labelledby="daily" className="overflow-hidden rounded-[24px] bg-white shadow-soft">
          <div className="flex items-end justify-between bg-gradient-to-r from-sun-100 to-white px-4 pb-3 pt-4">
            <div>
              <h2 id="daily" className="text-xl font-extrabold text-ink">
                ภารกิจประจำวัน
              </h2>
              <p className="text-sm text-ink-muted">รีเซ็ตตอนเที่ยงคืนทุกวัน</p>
            </div>
            <Gift className="size-9 text-orange-500" aria-hidden />
          </div>

          <ul className="flex flex-col divide-y divide-line px-4">
            {/* เช็กอิน 7 วัน */}
            <li className="flex flex-col gap-3 py-4">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">เช็กอินรายวัน</p>
                  <p className="text-sm text-ink-muted">{r.streak > 0 ? `เช็กอินติดกัน ${r.streak} วัน` : "เช็กอินติดกันได้เหรียญเพิ่มขึ้นทุกวัน"}</p>
                </div>
                <Button size="sm" onClick={doCheckIn} disabled={r.checkedInToday} loading={checkIn.pending}>
                  {r.checkedInToday ? "เช็กอินแล้ว" : "เช็กอิน"}
                </Button>
              </div>
              <ol className="grid grid-cols-7 gap-1.5" aria-label="เช็กอิน 7 วัน">
                {CHECKIN_REWARDS.map((c, i) => {
                  const done = i < r.cycleDone;
                  const today = i === r.cycleDone && !r.checkedInToday;
                  return (
                    <li key={i} className={cn("flex flex-col items-center gap-0.5 rounded-xl px-0.5 py-2", done ? "bg-orange-50" : today ? "bg-orange-50 ring-2 ring-orange-500" : "bg-cream")}>
                      <span className={cn("text-[11px] font-semibold", today ? "text-orange-700" : "text-ink-muted")}>{today ? "วันนี้" : `วันที่ ${i + 1}`}</span>
                      {done ? <Check className="size-5 text-grass-700" aria-label="เช็กอินแล้ว" /> : <Coin className="size-5" />}
                      <span className="text-sm font-bold tabular-nums text-ink">{c}</span>
                    </li>
                  );
                })}
              </ol>
            </li>

            {/* ดูโฆษณา */}
            <li className="flex items-center gap-3 py-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-sky-100 text-sky-700">
                <Clapperboard className="size-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink">{`ดูโฆษณา (${r.adsWatched}/${AD_DAILY_MAX})`}</p>
                <p className="flex items-center gap-1 text-sm text-ink-muted">
                  <Coin className="size-4 text-[9px]" /> {`รับ ${AD_REWARD} เหรียญทุกครั้งที่ดูจบ`}
                </p>
              </div>
              <Button size="sm" onClick={() => setAd(true)} disabled={r.adsWatched >= AD_DAILY_MAX}>
                {r.adsWatched >= AD_DAILY_MAX ? "ครบแล้ว" : "ดูเลย"}
              </Button>
            </li>

            {/* ภารกิจ */}
            {r.quests
              .filter((q) => !cannotSell || q.id !== "listing")
              .map((q) => (
                <QuestRow
                  key={q.id}
                  q={q}
                  busy={claim.pending}
                  onClaim={async () => {
                    const res = await claim.mutate(q.id);
                    if (res.ok) toast(`รับ ${res.value} เหรียญแล้ว`, "success");
                  }}
                />
              ))}
          </ul>
        </section>

        {/* B-64: คูปองที่แลกแล้ว (เดิมเห็นได้แค่ตอนชำระเงิน) */}
        {(() => {
          const mine = r.coupons.filter((c) => !c.usedAt && new Date(c.expiresAt).getTime() > now);
          return mine.length ? (
            <section aria-labelledby="my-coupons" className="flex flex-col gap-2">
              <h2 id="my-coupons" className="text-lg font-bold text-ink">
                {`คูปองของฉัน (${mine.length})`}
              </h2>
              <ul className="flex flex-col gap-2">
                {mine.map((c) => {
                  const Icon = c.kind === "freeship" ? Truck : Percent;
                  return (
                    <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-orange-500/50 bg-white p-3">
                      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", c.kind === "freeship" ? "bg-grass-100 text-grass-700" : "bg-orange-100 text-orange-700")}>
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{c.label}</span>
                        <span className="block text-xs text-ink-muted">{`ใช้ได้ถึง ${shortDate(c.expiresAt)} · เลือกใช้ตอนชำระเงิน`}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null;
        })()}

        {/* แลกรางวัล */}
        <section ref={shopRef} aria-labelledby="shop" className="scroll-mt-16 flex flex-col gap-2.5">
          <div>
            <h2 id="shop" className="text-lg font-bold text-ink">
              แลกคูปอง
            </h2>
            <p className="text-sm text-ink-muted">{`ใช้ได้ตอนชำระเงิน · อายุ ${COUPON_DAYS} วันนับจากวันที่แลก`}</p>
          </div>
          <ul className="grid grid-cols-2 gap-2.5">
            {REWARD_SHOP.map((o) => {
              const can = r.coins >= o.cost;
              const Icon = o.kind === "freeship" ? Truck : Percent;
              return (
                <li key={o.id} className="flex flex-col gap-2 rounded-[20px] bg-white p-3.5 shadow-soft">
                  <span className={cn("grid size-10 place-items-center rounded-xl", o.kind === "freeship" ? "bg-grass-100 text-grass-700" : "bg-orange-100 text-orange-700")}>
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-ink">{o.label}</p>
                    <p className="text-xs leading-snug text-ink-muted">{o.hint}</p>
                  </div>
                  <Button
                    size="sm"
                    variant={can ? "primary" : "secondary"}
                    disabled={!can}
                    loading={redeem.pending}
                    onClick={async () => {
                      if ((await redeem.mutate(o.id)).ok) toast(`แลก${o.label}แล้ว ใช้ได้ตอนชำระเงิน`, "success");
                    }}
                    className="w-full"
                  >
                    <Coin className="size-4 text-[9px]" /> {num(o.cost)}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <AdDialog open={ad} onClose={() => setAd(false)} />
    </>
  );
}

function QuestRow({ q, busy, onClaim }: { q: QuestView; busy: boolean; onClaim: () => void }) {
  const done = q.progress >= q.goal;
  return (
    <li className="flex items-center gap-3 py-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-orange-100 text-orange-700">
        <Ticket className="size-6" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug text-ink">{q.title}</p>
        <p className="flex items-center gap-1 text-sm text-ink-muted">
          <Coin className="size-4 text-[9px]" /> {`${q.reward} เหรียญ · ${q.progress}/${q.goal}`}
        </p>
      </div>
      {q.claimed ? (
        <span className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-cream-deep px-3 text-sm font-semibold text-ink-muted">
          <Check className="size-4" aria-hidden /> รับแล้ว
        </span>
      ) : done ? (
        <Button size="sm" onClick={onClaim} disabled={busy}>
          รับเหรียญ
        </Button>
      ) : (
        <Button size="sm" variant="secondary" asChild>
          <Link href={q.href}>
            ไปทำ <ChevronRight aria-hidden />
          </Link>
        </Button>
      )}
    </li>
  );
}

/** โฆษณาตัวอย่าง (DEMO): นับถอยหลังแล้วรับเหรียญ — เนื้อหาเมานต์ใหม่ทุกครั้งที่เปิด จึงนับเวลาใหม่เสมอ · ปิดได้ทุกเมื่อ */
function AdDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(v) => (!v ? onClose() : undefined)}>
      <DialogContent>
        <AdBody onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function AdBody({ onClose }: { onClose: () => void }) {
  const watch = useMutation(data.watchAd);
  const [left, setLeft] = useState(AD_SECONDS);
  const [claimed, setClaimed] = useState(false);
  useEffect(() => {
    const t = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(t);
  }, []);
  const done = left === 0;
  return (
    <>
      <DialogTitle>โฆษณาตัวอย่าง (DEMO)</DialogTitle>
      <DialogDescription>{done ? "ดูจบแล้ว รับเหรียญได้เลย" : `ดูอีก ${left} วินาทีเพื่อรับเหรียญ`}</DialogDescription>
      <div className="mt-3 grid aspect-video place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-orange-100 to-sun-300 text-center">
        <div>
          <p className="text-3xl">🪿</p>
          <p className="mt-1 text-lg font-extrabold text-ink">Waddle · ฝากงานในมอ</p>
          <p className="text-sm text-ink-soft">ข้อความโฆษณาตัวอย่างสำหรับทดลองระบบเหรียญ</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-cream-deep" aria-hidden>
        <div className="h-full rounded-full bg-orange-500 transition-[width] duration-1000 ease-linear" style={{ width: `${((AD_SECONDS - left) / AD_SECONDS) * 100}%` }} />
      </div>
      <div className="mt-4 grid grid-cols-[auto_1fr] gap-3">
        {/* ปิดได้ทุกเมื่อ (ไม่ได้เหรียญถ้ายังดูไม่จบ) */}
        <Button size="lg" variant="secondary" onClick={onClose} disabled={watch.pending}>
          ปิด
        </Button>
        <Button
          size="lg"
          disabled={!done || claimed}
          loading={watch.pending}
          onClick={async () => {
            // กันกดรับซ้ำ: กดแล้วล็อกปุ่มทันที จนกว่าหน้าต่างปิด (เคยรับซ้ำได้ตอนหน้าต่างยังไม่ปิด)
            if (claimed) return;
            setClaimed(true);
            const res = await watch.mutate();
            if (res.ok) {
              toast(`ได้รับ ${res.value} เหรียญ`, "success");
              onClose();
            } else setClaimed(false);
          }}
        >
          {done ? `รับ ${AD_REWARD} เหรียญ` : `รอ ${left} วินาที`}
        </Button>
      </div>
    </>
  );
}
