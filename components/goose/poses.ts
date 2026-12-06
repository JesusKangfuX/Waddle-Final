import type { Transition } from "framer-motion";
import type { GooseState } from "@/components/goose/states";
import type { BeakMode, EyeMode } from "@/components/goose/parts";
import type { Loop } from "@/components/goose/pivot";

/* ท่าทางของแต่ละสถานะ — อิงอารมณ์จากแผ่นออกแบบ: ปกติ · ยิ้ม · ตกใจ · ลน/หัวร้อน · กวน ๆ */

export const loop = (duration: number, extra: Transition = {}): Transition => ({
  duration,
  repeat: Infinity,
  ease: "easeInOut",
  ...extra,
});

export type Particle =
  | "dots"
  | "question"
  | "sweat"
  | "exclaim"
  | "sparkles"
  | "confetti"
  | "zzz"
  | "stars"
  | "coin"
  | "bubbles"
  | "hearts"
  | "lines";

export type Pose = {
  eyes: EyeMode;
  beak: BeakMode;
  cheeks?: number;
  blink?: "normal" | "slow";
  /** ถือกล่องพัสดุ */
  box?: boolean;
  root?: Loop;
  body?: Loop;
  face?: Loop;
  wingL?: Loop;
  wingR?: Loop;
  footL?: Loop;
  footR?: Loop;
  shadow?: Loop;
  particles?: Particle[];
};

const breathe: Loop = { animate: { scaleY: [1, 1.022, 1], scaleX: [1, 0.993, 1] }, transition: loop(3) };
const sway = (deg: number, d: number): Loop => ({ animate: { rotate: [-deg, deg, -deg] }, transition: loop(d) });

/** เดินโยกซ้ายขวา ตีนแบนตบพื้น (เดินอยู่กับที่) */
const waddleRoot: Loop = {
  animate: { rotate: [-6, 6, -6], y: [0, -4, 0, -4, 0] },
  transition: { rotate: loop(0.9), y: loop(0.9, { ease: "easeInOut" }) },
};
const stepL: Loop = { animate: { y: [0, -9, 0, 0, 0], rotate: [0, -10, 0, 0, 0] }, transition: loop(0.9) };
const stepR: Loop = { animate: { y: [0, 0, 0, -9, 0], rotate: [0, 0, 0, 10, 0] }, transition: loop(0.9) };

const jump = (h: number, d: number): Loop => ({
  animate: { y: [0, -h, 0, 0], scaleY: [0.94, 1.04, 0.92, 1] },
  transition: { duration: d, repeat: Infinity, times: [0, 0.4, 0.75, 1], ease: "easeOut" },
});
const jumpShadow = (d: number): Loop => ({
  animate: { scale: [1, 0.7, 1, 1], opacity: [1, 0.6, 1, 1] },
  transition: { duration: d, repeat: Infinity, times: [0, 0.4, 0.75, 1], ease: "easeOut" },
});

export const POSES: Record<GooseState, Pose> = {
  idle: {
    eyes: "open",
    beak: "closed",
    blink: "normal",
    body: breathe,
    face: { animate: { x: [0, 0, 3, 3, 0], rotate: [0, 0, 3, 3, 0] }, transition: loop(6) },
    wingL: sway(4, 3),
    wingR: sway(4, 3),
  },
  wave: {
    eyes: "happy",
    beak: "smile",
    body: breathe,
    face: { animate: { rotate: [-3, 4, -3] }, transition: loop(1.2) },
    wingL: sway(3, 1.2),
    wingR: { animate: { rotate: [-30, -70, -30] }, transition: loop(0.6) },
    particles: ["lines"],
  },
  loading: {
    eyes: "open",
    beak: "closed",
    blink: "normal",
    root: waddleRoot,
    footL: stepL,
    footR: stepR,
    wingL: { animate: { rotate: [0, 12, 0] }, transition: loop(0.45) },
    wingR: { animate: { rotate: [0, -12, 0] }, transition: loop(0.45) },
  },
  waiting: {
    eyes: "open",
    beak: "closed",
    blink: "normal",
    root: waddleRoot,
    footL: stepL,
    footR: stepR,
    face: { animate: { x: [-6, -6, 6, 6, -6] }, transition: loop(3.6) },
    wingL: { animate: { rotate: [0, 10, 0] }, transition: loop(0.45) },
    wingR: { animate: { rotate: [0, -10, 0] }, transition: loop(0.45) },
    particles: ["dots"],
  },
  thinking: {
    eyes: "up",
    beak: "closed",
    blink: "slow",
    body: breathe,
    root: { animate: { rotate: [5, 8, 5] }, transition: loop(2.4) },
    face: { animate: { x: [2, 4, 2] }, transition: loop(2.4) },
    wingL: sway(3, 2.4),
    wingR: { animate: { rotate: [-58, -62, -58] }, transition: loop(2.4) },
    particles: ["question"],
  },
  ordering: {
    eyes: "squint",
    beak: "open",
    root: { animate: { rotate: [-3, 3, -3], x: [-2, 2, -2] }, transition: loop(0.26) },
    wingL: { animate: { rotate: [10, 45, 10] }, transition: loop(0.22) },
    wingR: { animate: { rotate: [-10, -45, -10] }, transition: loop(0.22) },
    particles: ["sweat"],
  },
  searching: {
    eyes: "wide",
    beak: "open",
    body: breathe,
    face: { animate: { x: [-7, -7, 7, 7, -7] }, transition: loop(1.6) },
    wingL: { animate: { rotate: [20, 28, 20] }, transition: loop(0.8) },
    wingR: { animate: { rotate: [-20, -28, -20] }, transition: loop(0.8) },
    particles: ["exclaim"],
  },
  delivering: {
    eyes: "happy",
    beak: "smile",
    box: true,
    root: jump(10, 0.6),
    shadow: jumpShadow(0.6),
    wingL: { animate: { rotate: [-58, -54, -58] }, transition: loop(0.3) },
    wingR: { animate: { rotate: [58, 54, 58] }, transition: loop(0.3) },
    footL: { animate: { rotate: [0, -12, 0] }, transition: loop(0.3) },
    footR: { animate: { rotate: [0, 12, 0] }, transition: loop(0.3) },
  },
  laundry: {
    eyes: "happy",
    beak: "smile",
    body: breathe,
    face: sway(3, 2),
    wingL: sway(5, 2),
    wingR: sway(5, 2),
    particles: ["bubbles"],
  },
  library: {
    eyes: "up",
    beak: "closed",
    blink: "slow",
    body: breathe,
    root: { animate: { rotate: [5, 8, 5] }, transition: loop(2.4) },
    wingR: { animate: { rotate: [-58, -62, -58] }, transition: loop(2.4) },
    particles: ["question"],
  },
  market: {
    eyes: "happy",
    beak: "open",
    body: breathe,
    wingL: sway(3, 1),
    wingR: { animate: { rotate: [-30, -70, -30] }, transition: loop(0.5) },
    particles: ["lines"],
  },
  activity: {
    eyes: "happy",
    beak: "open",
    root: jump(16, 0.7),
    shadow: jumpShadow(0.7),
    wingL: { animate: { rotate: [20, 70, 20] }, transition: loop(0.35) },
    wingR: { animate: { rotate: [-20, -70, -20] }, transition: loop(0.35) },
    particles: ["sparkles"],
  },
  payment: {
    eyes: "smug",
    beak: "smile",
    body: breathe,
    face: { animate: { rotate: [-4, -2, -4] }, transition: loop(1.4) },
    wingL: sway(3, 2),
    wingR: { animate: { rotate: [-62, -70, -62] }, transition: loop(0.7) },
    particles: ["coin"],
  },
  success: {
    eyes: "happy",
    beak: "open",
    root: jump(18, 0.75),
    shadow: jumpShadow(0.75),
    wingL: { animate: { rotate: [30, 80, 30] }, transition: loop(0.375) },
    wingR: { animate: { rotate: [-30, -80, -30] }, transition: loop(0.375) },
    particles: ["confetti"],
  },
  empty: {
    eyes: "closed",
    beak: "closed",
    body: { animate: { scaleY: [1, 1.035, 1], scaleX: [1, 0.99, 1] }, transition: loop(3.6) },
    root: { animate: { rotate: [-4, -2, -4] }, transition: loop(3.6) },
    particles: ["zzz"],
  },
  error: {
    eyes: "dizzy",
    beak: "open",
    root: { animate: { rotate: [-9, 9, -9] }, transition: loop(1.8) },
    wingL: { animate: { rotate: [10, 30, 10] }, transition: loop(0.9) },
    wingR: { animate: { rotate: [-30, -10, -30] }, transition: loop(0.9) },
    particles: ["stars"],
  },
  serious: {
    eyes: "open",
    beak: "closed",
    cheeks: 0.45,
    blink: "slow",
    body: { animate: { scaleY: [1, 1.012, 1] }, transition: loop(4) },
  },
};

export const BLINK: Record<"normal" | "slow", Loop> = {
  normal: {
    animate: { scaleY: [1, 1, 0.1, 1, 1] },
    transition: { duration: 4.2, repeat: Infinity, times: [0, 0.9, 0.93, 0.96, 1] },
  },
  slow: {
    animate: { scaleY: [1, 1, 0.1, 0.1, 1] },
    transition: { duration: 6, repeat: Infinity, times: [0, 0.82, 0.88, 0.94, 1] },
  },
};
