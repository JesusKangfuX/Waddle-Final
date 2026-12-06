"use client";

import { createContext, useContext } from "react";
import { m, type Transition } from "framer-motion";

/*
 * Pivot: หมุน/ขยับรอบจุด (x,y) ในพิกัด viewBox
 * Framer Motion ใช้ transform-box: fill-box กับ SVG → ใส่สี่เหลี่ยมล่องหนขนาดสมมาตร
 * รอบจุดหมุน ให้ origin 50% 50% ตรงกับ (x,y) พอดี
 */

export type Keyframes = Record<string, number | number[]>;
export type Loop = { animate: Keyframes; transition?: Transition };

const ANCHOR = 420;

function still(loop: Loop, frame: number): Loop {
  const animate: Keyframes = {};
  for (const [k, v] of Object.entries(loop.animate)) {
    animate[k] = Array.isArray(v) ? v[Math.min(frame, v.length - 1)] : v;
  }
  return { animate, transition: { duration: 0 } };
}

export const ReduceMotion = createContext(false);

export function Pivot({
  x,
  y,
  anim,
  frame = 0,
  children,
}: {
  x: number;
  y: number;
  anim?: Loop;
  /** เฟรมที่ใช้เป็นท่านิ่งเมื่อลดการเคลื่อนไหว */
  frame?: number;
  children: React.ReactNode;
}) {
  const reduce = useContext(ReduceMotion);
  if (!anim) return <g>{children}</g>;
  const a = reduce ? still(anim, frame) : anim;
  return (
    <g transform={`translate(${x} ${y})`}>
      <m.g initial={false} animate={a.animate} transition={a.transition}>
        <rect x={-ANCHOR} y={-ANCHOR} width={ANCHOR * 2} height={ANCHOR * 2} fill="none" />
        <g transform={`translate(${-x} ${-y})`}>{children}</g>
      </m.g>
    </g>
  );
}
