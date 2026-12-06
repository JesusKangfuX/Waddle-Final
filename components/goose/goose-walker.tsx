"use client";

import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { usePrefs } from "@/lib/prefs";
import { Pivot, ReduceMotion } from "@/components/goose/pivot";
import { loop } from "@/components/goose/poses";
import { SideBody, SideFace, SideFoot, SideWing, Tuft } from "@/components/goose/parts";
import { OutfitHead } from "@/components/goose/outfits";
import { AntBuddy } from "@/components/goose/ant";
import { GOOSE, INK } from "@/components/goose/palette";
import type { GooseLook } from "@/components/goose/states";
import { cn } from "@/lib/utils";

/**
 * ห่านเดินไปมา (มุมข้าง) — ใช้ตอน "รอ": รอข้อเสนอ รอมดรับงาน รอตรวจโพสต์
 * เดินเปิดตัวโยกซ้ายขวา ตีนแบนตบพื้น เดินสุดทางแล้วหันกลับ
 */
export function GooseWalker({
  look = {},
  className,
  label = "ห่านน้อยเดินไปมารออยู่",
  speed = 1,
}: {
  look?: GooseLook;
  className?: string;
  label?: string;
  /** 1 = ปกติ, มากกว่า 1 = เร็วขึ้น */
  speed?: number;
}) {
  const osReduce = useReducedMotion();
  const { reduceMotion } = usePrefs();
  const reduce = Boolean(osReduce || reduceMotion);
  const step = 0.42 / speed;
  const trip = 9 / speed;

  const goose = (
    <g>
      <Pivot x={120} y={226} anim={{ animate: { rotate: [-4, 4, -4], y: [0, -5, 0, -5, 0] }, transition: { rotate: loop(step * 2), y: loop(step * 2) } }}>
        <Pivot x={104} y={206} anim={{ animate: { rotate: [-18, 18, -18], y: [0, -8, 0] }, transition: { rotate: loop(step * 2), y: loop(step) } }}>
          <SideFoot x={104} />
        </Pivot>
        <SideBody />
        <Pivot x={128} y={140} anim={{ animate: { rotate: [0, -10, 0] }, transition: loop(step) }}>
          <SideWing />
        </Pivot>
        <Pivot x={136} y={206} anim={{ animate: { rotate: [18, -18, 18], y: [-8, 0, -8] }, transition: { rotate: loop(step * 2), y: loop(step) } }}>
          <SideFoot x={136} />
        </Pivot>
        {look.baby && !look.outfit ? (
          <g transform="translate(30 4)">
            <Tuft />
          </g>
        ) : null}
        {look.outfit && look.outfit !== "none" && look.outfit !== "scarf" ? (
          <g transform="translate(150 40) scale(0.9) translate(-120 -44)">
            <OutfitHead outfit={look.outfit} />
          </g>
        ) : null}
        <SideFace />
        {look.buddy ? (
          <g transform="translate(150 24) scale(1.05)">
            <AntBuddy />
          </g>
        ) : null}
      </Pivot>
    </g>
  );

  return (
    <ReduceMotion.Provider value={reduce}>
      <LazyMotion features={domAnimation}>
        <svg viewBox="0 0 400 150" role="img" aria-label={label} className={cn("block h-auto w-full overflow-visible", className)}>
          <path d="M8 141 H392" stroke={INK} strokeOpacity="0.14" strokeWidth="3" strokeDasharray="2 12" strokeLinecap="round" />
          {reduce ? (
            <g transform="translate(134 14) scale(0.55)">{goose}</g>
          ) : (
            <m.g
              initial={false}
              animate={{ x: [0, 250, 250, 0, 0] }}
              transition={{ duration: trip, repeat: Infinity, times: [0, 0.47, 0.5, 0.97, 1], ease: "linear" }}
            >
              <g transform="translate(10 0)">
                <ellipse cx="66" cy="141" rx="40" ry="4.5" fill={GOOSE.shadow} opacity="0.12" />
                <Pivot
                  x={66}
                  y={80}
                  anim={{ animate: { scaleX: [1, 1, -1, -1, 1] }, transition: { duration: trip, repeat: Infinity, times: [0, 0.47, 0.5, 0.97, 1], ease: "linear" } }}
                >
                  <g transform="translate(0 14) scale(0.55)">{goose}</g>
                </Pivot>
              </g>
            </m.g>
          )}
        </svg>
      </LazyMotion>
    </ReduceMotion.Provider>
  );
}
