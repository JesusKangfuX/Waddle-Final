"use client";

import { LazyMotion, domAnimation, useReducedMotion } from "framer-motion";
import { usePrefs } from "@/lib/prefs";
import { useGooseRegistration } from "@/components/goose/goose-registry";
import type { GooseLook, GooseState } from "@/components/goose/states";
import { Pivot, ReduceMotion } from "@/components/goose/pivot";
import { BLINK, POSES, loop, type Particle } from "@/components/goose/poses";
import { Beak, Body, Cheeks, Eggshell, Eyes, Foot, Shadow, Tuft, Wing } from "@/components/goose/parts";
import {
  Boots,
  Coin,
  Heart,
  OutfitBack,
  OutfitBody,
  OutfitFront,
  OutfitHead,
  ParcelBox,
  hasBoots,
  headTop,
} from "@/components/goose/outfits";
import { AntBuddy } from "@/components/goose/ant";
import { GOOSE, INK } from "@/components/goose/palette";

/** ห่านน้อยแบบเต็ม (โหลด lazy ผ่าน components/goose/goose.tsx เท่านั้น) */
export default function GooseArt({
  state,
  look = {},
  allowMany = false,
}: {
  state: GooseState;
  look?: GooseLook;
  allowMany?: boolean;
}) {
  useGooseRegistration(allowMany);
  const osReduce = useReducedMotion();
  const { reduceMotion } = usePrefs();
  const reduce = Boolean(osReduce || reduceMotion);
  const pose = POSES[state];
  const outfit = look.outfit ?? "none";
  const baby = Boolean(look.baby);
  const boots = hasBoots(outfit);

  return (
    <ReduceMotion.Provider value={reduce}>
      <LazyMotion features={domAnimation}>
        <svg viewBox="0 0 240 240" className="block size-full overflow-visible" aria-hidden focusable="false">
          {look.sparkle ? <Aura /> : null}
          <Pivot x={120} y={229} anim={pose.shadow}>
            <Shadow width={baby ? 66 : 62} />
          </Pivot>

          <g transform={baby ? "translate(120 228) scale(0.9) translate(-120 -228)" : undefined}>
            <Pivot x={120} y={226} anim={pose.root}>
              <OutfitBack outfit={outfit} />
              {!baby && !boots ? (
                <>
                  <Pivot x={104} y={206} anim={pose.footL}>
                    <Foot side="left" />
                  </Pivot>
                  <Pivot x={136} y={206} anim={pose.footR}>
                    <Foot side="right" />
                  </Pivot>
                </>
              ) : null}
              {boots && !baby ? <Boots /> : null}

              <Pivot x={120} y={216} anim={pose.body}>
                <Body />
                <OutfitBody outfit={outfit} />
                {pose.box ? <ParcelBox /> : null}
                <Pivot x={80} y={130} anim={pose.wingL}>
                  <Wing side="left" />
                </Pivot>
                <Pivot x={160} y={130} anim={pose.wingR}>
                  <Wing side="right" />
                </Pivot>
                <OutfitFront outfit={outfit} />
                {baby ? <Eggshell /> : null}

                <Pivot x={120} y={86} anim={pose.face}>
                  <Cheeks opacity={pose.cheeks ?? 0.95} />
                  <Pivot x={120} y={78} anim={pose.blink ? BLINK[pose.blink] : undefined}>
                    <Eyes mode={pose.eyes} />
                  </Pivot>
                  <Beak mode={pose.beak} />
                </Pivot>
                {baby && outfit === "none" ? <Tuft /> : null}
                <OutfitHead outfit={outfit} />
                {look.buddy ? (
                  <Pivot x={122} y={headTop(outfit, baby)} anim={{ animate: { rotate: [-4, 4, -4], y: [0, -2, 0] }, transition: loop(1.4) }}>
                    <g transform={`translate(122 ${headTop(outfit, baby) + 2}) scale(1.05)`}>
                      <AntBuddy />
                    </g>
                  </Pivot>
                ) : null}
              </Pivot>
            </Pivot>
          </g>

          {(pose.particles ?? []).map((p) => (
            <Particles key={p} kind={p} />
          ))}
        </svg>
      </LazyMotion>
    </ReduceMotion.Provider>
  );
}

/* ------------------------------------------------------------------ */
/* อนุภาค/เอฟเฟกต์ประกอบ                                                */
/* ------------------------------------------------------------------ */

export function Sparkle({ x, y, r = 8, fill = GOOSE.sparkle }: { x: number; y: number; r?: number; fill?: string }) {
  const k = r * 0.28;
  return (
    <path
      d={`M${x} ${y - r} C${x + k} ${y - k} ${x + k} ${y - k} ${x + r} ${y} C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + r} C${x - k} ${y + k} ${x - k} ${y + k} ${x - r} ${y} C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - r} Z`}
      fill={fill}
      stroke={INK}
      strokeWidth="2"
      strokeLinejoin="round"
    />
  );
}

/** ประกายวิ้งรอบตัว (ระดับสูงสุด) */
function Aura() {
  const spots = [
    { x: 34, y: 70, r: 9, d: 0 },
    { x: 206, y: 58, r: 11, d: 0.5 },
    { x: 214, y: 150, r: 7, d: 1 },
    { x: 26, y: 160, r: 7, d: 1.4 },
    { x: 196, y: 108, r: 5, d: 0.8 },
  ];
  return (
    <>
      <circle cx="120" cy="130" r="104" fill={GOOSE.yellow} opacity="0.14" />
      {spots.map((s, i) => (
        <Pivot
          key={i}
          x={s.x}
          y={s.y}
          frame={1}
          anim={{ animate: { scale: [0.4, 1.1, 0.4], opacity: [0.3, 1, 0.3], rotate: [0, 45, 90] }, transition: { duration: 2, repeat: Infinity, delay: s.d } }}
        >
          <Sparkle x={s.x} y={s.y} r={s.r} />
        </Pivot>
      ))}
    </>
  );
}

const CONFETTI = [GOOSE.beak, GOOSE.sky, GOOSE.green, GOOSE.yellow, GOOSE.cheek];
const CONFETTI_X = [14, 32, 50, 70, 170, 190, 208, 226, 24, 216];

function orbit(i: number, rx: number, ry: number) {
  const steps = 9;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let k = 0; k < steps; k++) {
    const a = (Math.PI * 2 * k) / (steps - 1) + (i * Math.PI * 2) / 3;
    xs.push(Math.round(Math.cos(a) * rx * 10) / 10);
    ys.push(Math.round(Math.sin(a) * ry * 10) / 10);
  }
  return { x: xs, y: ys };
}

const TXT = { fontFamily: "var(--font-display)", fontWeight: 700, stroke: INK, strokeWidth: 2.4, paintOrder: "stroke" as const };

function Particles({ kind }: { kind: Particle }) {
  switch (kind) {
    case "dots":
      return (
        <g>
          <rect x="166" y="22" width="58" height="30" rx="15" fill={GOOSE.white} stroke={INK} strokeWidth="3" />
          <path d="M176 50 L170 60 L184 51" fill={GOOSE.white} stroke={INK} strokeWidth="3" strokeLinejoin="round" />
          <rect x="172" y="47" width="14" height="5" fill={GOOSE.white} />
          {[0, 1, 2].map((i) => (
            <Pivot
              key={i}
              x={181 + i * 14}
              y={37}
              anim={{ animate: { y: [0, -5, 0, 0], opacity: [0.4, 1, 0.4, 0.4] }, transition: { duration: 1.2, repeat: Infinity, delay: i * 0.18, times: [0, 0.25, 0.5, 1] } }}
            >
              <circle cx={181 + i * 14} cy={37} r="4.2" fill={GOOSE.beak} />
            </Pivot>
          ))}
        </g>
      );
    case "question":
      return (
        <Pivot x={186} y={44} anim={{ animate: { y: [0, -6, 0], rotate: [-8, 8, -8] }, transition: loop(1.6) }}>
          <text x="174" y="58" fontSize="40" fill={GOOSE.beak} {...TXT}>
            ?
          </text>
        </Pivot>
      );
    case "exclaim":
      return (
        <Pivot x={188} y={40} anim={{ animate: { scale: [1, 1.25, 1] }, transition: loop(0.5) }}>
          <text x="178" y="56" fontSize="40" fill={GOOSE.red} {...TXT}>
            !
          </text>
        </Pivot>
      );
    case "sweat":
      return (
        <>
          {[
            { x: 66, y: 60, d: 0 },
            { x: 176, y: 52, d: 0.35 },
          ].map((s) => (
            <Pivot
              key={s.x}
              x={s.x}
              y={s.y}
              frame={1}
              anim={{ animate: { y: [0, 16], opacity: [1, 0] }, transition: { duration: 0.8, repeat: Infinity, ease: "easeIn", delay: s.d } }}
            >
              <path
                d={`M${s.x} ${s.y - 9} C${s.x + 6} ${s.y - 1} ${s.x + 6} ${s.y + 5} ${s.x} ${s.y + 5} C${s.x - 6} ${s.y + 5} ${s.x - 6} ${s.y - 1} ${s.x} ${s.y - 9} Z`}
                fill={GOOSE.sky}
                stroke={INK}
                strokeWidth="2.2"
              />
            </Pivot>
          ))}
          <Pivot x={186} y={30} anim={{ animate: { rotate: [0, 360] }, transition: { duration: 1.2, repeat: Infinity, ease: "linear" } }}>
            <path d="M186 30 m-2 0 a2 2 0 1 1 4 0 a5 5 0 1 1 -10 0 a8 8 0 1 1 16 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          </Pivot>
        </>
      );
    case "sparkles":
    case "confetti":
      return (
        <>
          {CONFETTI_X.map((x, i) => (
            <Pivot
              key={i}
              x={x}
              y={12}
              frame={1}
              anim={{
                animate: { y: [-10, 60, 120], rotate: [0, 160, 320], opacity: [1, 1, 0] },
                transition: { duration: 1.6 + (i % 3) * 0.3, repeat: Infinity, delay: (i % 5) * 0.2, ease: "easeIn" },
              }}
            >
              {kind === "sparkles" ? (
                <Sparkle x={x} y={12} r={6} fill={CONFETTI[i % 5]} />
              ) : i % 2 ? (
                <rect x={x - 4} y={6} width="8" height="12" rx="2" fill={CONFETTI[i % 5]} stroke={INK} strokeWidth="1.6" />
              ) : (
                <circle cx={x} cy={12} r="4.5" fill={CONFETTI[i % 5]} stroke={INK} strokeWidth="1.6" />
              )}
            </Pivot>
          ))}
        </>
      );
    case "zzz":
      return (
        <>
          {[
            { x: 166, y: 52, s: 16 },
            { x: 184, y: 36, s: 20 },
            { x: 204, y: 18, s: 25 },
          ].map((z, i) => (
            <Pivot
              key={i}
              x={z.x}
              y={z.y}
              frame={1}
              anim={{ animate: { opacity: [0, 1, 0], y: [8, -6] }, transition: { duration: 2.4, repeat: Infinity, delay: i * 0.6, ease: "easeOut" } }}
            >
              <text x={z.x} y={z.y} fontSize={z.s} fill={GOOSE.sky} {...TXT} strokeWidth={2}>
                z
              </text>
            </Pivot>
          ))}
        </>
      );
    case "stars":
      return (
        <>
          {[0, 1, 2].map((i) => (
            <Pivot key={i} x={120} y={24} anim={{ animate: orbit(i, 40, 10), transition: { duration: 1.6, repeat: Infinity, ease: "linear" } }}>
              <Sparkle x={120} y={24} r={8} />
            </Pivot>
          ))}
        </>
      );
    case "coin":
      return (
        <Pivot x={206} y={104} anim={{ animate: { y: [0, -12, 0], scaleX: [1, 0.3, 1] }, transition: { y: loop(0.8), scaleX: loop(1.6) } }}>
          <Coin x={206} y={104} />
        </Pivot>
      );
    case "bubbles":
      return (
        <>
          {[64, 176, 84, 160].map((x, i) => (
            <Pivot
              key={x}
              x={x}
              y={130}
              frame={1}
              anim={{
                animate: { y: [0, -96], opacity: [0, 1, 1, 0], scale: [0.6, 1, 1.1, 1.15] },
                transition: { duration: 2.6, repeat: Infinity, delay: i * 0.65, ease: "easeOut" },
              }}
            >
              <circle cx={x} cy={130} r={i % 2 ? 7 : 9} fill={GOOSE.white} fillOpacity="0.6" stroke={INK} strokeWidth="2" />
              <circle cx={x - 2.5} cy={127} r="2" fill={GOOSE.white} />
            </Pivot>
          ))}
        </>
      );
    case "hearts":
      return (
        <>
          {[60, 180].map((x, i) => (
            <Pivot key={x} x={x} y={60} frame={1} anim={{ animate: { y: [0, -24], opacity: [0, 1, 0] }, transition: { duration: 1.8, repeat: Infinity, delay: i * 0.6 } }}>
              <Heart x={x} y={60} s={2.2} fill={GOOSE.heart} />
            </Pivot>
          ))}
        </>
      );
    case "lines":
      return (
        <Pivot x={204} y={60} anim={{ animate: { opacity: [0.3, 1, 0.3], scale: [0.9, 1.1, 0.9] }, transition: loop(0.6) }}>
          <g stroke={INK} strokeWidth="3.4" strokeLinecap="round">
            <path d="M194 44 l12 -10" />
            <path d="M200 60 h16" />
            <path d="M194 76 l12 10" />
          </g>
        </Pivot>
      );
    default:
      return null;
  }
}
