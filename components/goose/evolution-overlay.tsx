"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { data, useQuery } from "@/lib/data";
import { STAGES, TRACK_META } from "@/components/goose/evolution";
import { Goose } from "@/components/goose/goose";
import { Button } from "@/components/ui/button";

/**
 * ฉากกลายร่าง — แสดงเมื่อห่านประจำตัวขึ้นระดับใหม่ (session.evolution)
 * ลำดับ: ห่านเดิมสั่น/เรืองแสง → แฟลชขาว → ห่านร่างใหม่กระโดดดีใจ + ประกาย
 */
export function EvolutionOverlay() {
  const { data: session } = useQuery("session", () => data.getSession());
  const pathname = usePathname();
  const evo = session?.evolution ?? null;
  // ไม่เด้งทับหน้าที่กำลังใช้งาน (เช่น รายได้/ชำระเงิน) — รอจนกลับหน้าหลัก
  if (!evo || (pathname !== "/" && pathname !== "/ant")) return null;
  return <EvolutionScene key={`${evo.track}-${evo.toLevel}`} evo={evo} />;
}

function EvolutionScene({ evo }: { evo: { track: "user" | "ant"; fromLevel: number; toLevel: number } }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<0 | 1 | 2>(reduce ? 2 : 0);

  useEffect(() => {
    if (reduce) return;
    const a = setTimeout(() => setPhase(1), 1500);
    const b = setTimeout(() => setPhase(2), 2100);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [reduce]);

  const list = STAGES[evo.track];
  const from = list.find((s) => s.level === evo.fromLevel) ?? list[0];
  const to = list.find((s) => s.level === evo.toLevel) ?? list[list.length - 1];

  return (
    <LazyMotion features={domAnimation}>
      <div role="dialog" aria-modal="true" aria-labelledby="evo-title" className="fixed inset-0 z-[70] grid place-items-center bg-ink/70 p-6 backdrop-blur-sm">
        <m.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="relative flex w-full max-w-[340px] flex-col items-center overflow-hidden rounded-3xl bg-white px-6 pb-6 pt-8 text-center shadow-float"
        >
          {/* แสงหมุนด้านหลัง */}
          <m.div
            aria-hidden
            className="absolute left-1/2 top-[136px] size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-60"
            style={{
              background:
                "repeating-conic-gradient(from 0deg, rgb(246 196 69 / 0.35) 0deg 10deg, transparent 10deg 24deg)",
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
          />
          <div className="relative grid size-[200px] place-items-center">
            <AnimatePresence mode="wait">
              {phase < 2 ? (
                <m.div
                  key="from"
                  animate={phase === 0 ? { x: [-3, 3, -3], filter: ["brightness(1)", "brightness(1.25)", "brightness(1)"] } : { scale: 1.15 }}
                  transition={phase === 0 ? { duration: 0.25, repeat: Infinity } : { duration: 0.3 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                >
                  <Goose state="ordering" look={from.look} size={190} decorative allowMany />
                </m.div>
              ) : (
                <m.div key="to" initial={{ scale: 0.4, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
                  <Goose state="success" look={to.look} size={190} decorative allowMany />
                </m.div>
              )}
            </AnimatePresence>
            {/* แฟลช */}
            <AnimatePresence>
              {phase === 1 ? (
                <m.div
                  key="flash"
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-white"
                  initial={{ scale: 0.2, opacity: 0 }}
                  animate={{ scale: 2.4, opacity: [0, 1, 1] }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.6 }}
                  style={{ boxShadow: "0 0 80px 40px rgb(246 196 69 / 0.6)" }}
                />
              ) : null}
            </AnimatePresence>
          </div>

          <div className="relative mt-2 min-h-[120px]">
            {phase < 2 ? (
              <>
                <p className="text-sm font-medium text-ink-muted">{TRACK_META[evo.track].title}</p>
                <p id="evo-title" className="mt-1 text-xl font-bold">
                  เอ๊ะ! ห่านกำลังจะกลายร่าง…
                </p>
              </>
            ) : (
              <m.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                <p className="text-sm font-medium text-orange-700">
                  Lv.{from.level} → Lv.{to.level}
                </p>
                <p id="evo-title" className="mt-1 text-2xl font-bold">
                  กลายร่างเป็น {to.name}!
                </p>
                <p className="mt-1 text-sm text-ink-muted">{to.blurb}</p>
              </m.div>
            )}
          </div>
          <Button size="lg" className="relative mt-4 w-full" disabled={phase < 2} onClick={() => data.clearEvolution()}>
            เย้! ไปต่อกัน
          </Button>
        </m.div>
      </div>
    </LazyMotion>
  );
}
