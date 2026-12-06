"use client";

import dynamic from "next/dynamic";
import { GOOSE_LABELS, type GooseLook, type GooseOutfit, type GooseState } from "@/components/goose/states";
import { cn } from "@/lib/utils";

export type { GooseLook, GooseOutfit, GooseState } from "@/components/goose/states";

/** ตัวจองที่ขนาดคงที่ — แสดงระหว่างโหลด chunk ห่าน กันเลย์เอาต์กระโดด */
function GoosePlaceholder() {
  return <span aria-hidden className="block size-full" />;
}

const GooseArt = dynamic(() => import("@/components/goose/goose-art"), {
  ssr: false,
  loading: GoosePlaceholder,
});

export type GooseProps = {
  state?: GooseState;
  /** ขนาดกล่อง (px) — กล่องเป็นสี่เหลี่ยมจัตุรัสเสมอ */
  size?: number;
  className?: string;
  /** "safety" บังคับท่า serious (ห้ามกวนในหน้าความปลอดภัย) */
  context?: "default" | "safety";
  /** ชุดของห่าน */
  outfit?: GooseOutfit;
  /** รูปลักษณ์ทั้งหมด (ใช้กับห่านประจำตัว) — ทับ outfit/withAnt */
  look?: GooseLook;
  /** มดน้อยคู่หูเกาะบนหัว */
  withAnt?: boolean;
  /** ตกแต่งล้วน → ซ่อนจาก screen reader */
  decorative?: boolean;
  label?: string;
  /** ใช้เฉพาะหน้าแกลเลอรี/หน้าวิวัฒนาการ */
  allowMany?: boolean;
};

/**
 * <Goose state="..." /> — ห่านน้อย (docs/MASCOT.md)
 * โหลดแบบ lazy แยก chunk ไม่บล็อกเนื้อหา; กล่องขนาดคงที่
 */
export function Goose({
  state = "idle",
  size = 160,
  className,
  context = "default",
  outfit,
  look,
  withAnt = false,
  decorative = false,
  label,
  allowMany = false,
}: GooseProps) {
  const finalState: GooseState = context === "safety" ? "serious" : state;
  const finalLook: GooseLook = look ?? { outfit, buddy: withAnt };
  const a11y = decorative
    ? { "aria-hidden": true as const }
    : { role: "img" as const, "aria-label": label ?? GOOSE_LABELS[finalState] };
  return (
    <span
      {...a11y}
      data-goose={finalState}
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size, height: size }}
    >
      <GooseArt state={finalState} look={finalLook} allowMany={allowMany} />
    </span>
  );
}
