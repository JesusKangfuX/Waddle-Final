/*
 * ชิ้นส่วน SVG ของห่านน้อย (viewBox 0 0 240 240) — วาดตามแผ่นออกแบบ Goose.png
 * ตัวทรงลูกแพร์ หัวกลมต่อกับตัว ปีกกลมมีหยัก ตีนส้มแบน เส้นขอบน้ำเงิน
 */
import { GOOSE, INK } from "@/components/goose/palette";

const LINE = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export const BODY_FRONT =
  "M120 30 C153 30 171 53 171 82 C171 101 165 111 167 123 C183 135 192 158 190 182 C188 206 162 217 120 217 C78 217 52 206 50 182 C48 158 57 135 73 123 C75 111 69 101 69 82 C69 53 87 30 120 30 Z";

export function Shadow({ width = 62 }: { width?: number }) {
  return <ellipse cx="120" cy="229" rx={width} ry="7" fill={GOOSE.shadow} opacity="0.13" />;
}

export function Body() {
  return (
    <g>
      <path d={BODY_FRONT} fill={GOOSE.body} {...LINE} />
      {/* แรเงาด้านขวาล่างให้ดูมีน้ำหนัก */}
      <path d="M171 146 C187 166 184 200 152 211 C171 195 176 172 171 146 Z" fill={GOOSE.shade} />
      {/* เส้นขอบหนาขึ้นด้านเงา (เส้นไม่เท่ากันให้ดูอบอุ่น) */}
      <path d="M167 123 C183 135 192 158 190 182 C188 206 162 217 120 217" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    </g>
  );
}

/* ---------------- หน้า ---------------- */

export type EyeMode = "open" | "wide" | "happy" | "closed" | "squint" | "smug" | "dizzy" | "up";

export function Eyes({ mode }: { mode: EyeMode }) {
  const xs = [101, 139];
  switch (mode) {
    case "happy":
      return (
        <g fill="none" stroke={GOOSE.eye} strokeWidth="3.4" strokeLinecap="round">
          {xs.map((x) => (
            <path key={x} d={`M${x - 6} 81 Q${x} 73 ${x + 6} 81`} />
          ))}
        </g>
      );
    case "closed":
      return (
        <g fill="none" stroke={GOOSE.eye} strokeWidth="3.2" strokeLinecap="round">
          {xs.map((x) => (
            <path key={x} d={`M${x - 6} 77 Q${x} 83 ${x + 6} 77`} />
          ))}
        </g>
      );
    case "squint":
      return (
        <g fill="none" stroke={GOOSE.eye} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M95 72 L106 78 L95 84" />
          <path d="M145 72 L134 78 L145 84" />
        </g>
      );
    case "smug":
      return (
        <g>
          <ellipse cx="101" cy="79" rx="4.4" ry="4" fill={GOOSE.eye} />
          <path d="M95 76 L107 76" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
          <path d="M134 72 L144 78 L134 84" fill="none" stroke={GOOSE.eye} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "dizzy":
      return (
        <g fill="none" stroke={GOOSE.eye} strokeWidth="2.4" strokeLinecap="round">
          {xs.map((x) => (
            <path key={x} d={`M${x} 78 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -6 0 a5 5 0 1 1 10 0 a6.5 6.5 0 1 1 -13 0`} />
          ))}
        </g>
      );
    case "wide":
      return (
        <g>
          {xs.map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="77" rx="5.6" ry="7" fill={GOOSE.eye} />
              <circle cx={x + 1.8} cy="74.2" r="2" fill={GOOSE.white} />
            </g>
          ))}
        </g>
      );
    case "up":
      return (
        <g>
          {xs.map((x) => (
            <g key={x}>
              <ellipse cx={x + 1} cy="75" rx="4.4" ry="5.6" fill={GOOSE.eye} />
              <circle cx={x + 2.4} cy="72.6" r="1.5" fill={GOOSE.white} />
            </g>
          ))}
        </g>
      );
    default:
      return (
        <g>
          {xs.map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="78" rx="4.4" ry="5.6" fill={GOOSE.eye} />
              <circle cx={x + 1.4} cy="75.8" r="1.5" fill={GOOSE.white} />
            </g>
          ))}
        </g>
      );
  }
}

export function Cheeks({ opacity = 0.95 }: { opacity?: number }) {
  return (
    <g fill={GOOSE.cheek} opacity={opacity}>
      <ellipse cx="87" cy="93" rx="9" ry="6" />
      <ellipse cx="153" cy="93" rx="9" ry="6" />
    </g>
  );
}

export type BeakMode = "closed" | "open" | "smile";

export function Beak({ mode }: { mode: BeakMode }) {
  if (mode === "open") {
    return (
      <g strokeLinejoin="round">
        <path d="M109 96 C110 110 130 110 131 96 Z" fill={GOOSE.mouth} stroke={INK} strokeWidth="3" />
        <path d="M104 89 C104 82 136 82 136 89 C136 95 128 98 120 98 C112 98 104 95 104 89 Z" fill={GOOSE.beak} stroke={INK} strokeWidth="3" />
      </g>
    );
  }
  return (
    <g strokeLinejoin="round">
      <path d="M104 90 C104 83 136 83 136 90 C137 98 129 103 120 103 C111 103 103 98 104 90 Z" fill={GOOSE.beak} stroke={INK} strokeWidth="3" />
      <path
        d={mode === "smile" ? "M108 93 C114 98 126 98 132 93" : "M108 94 C114 96 126 96 132 94"}
        fill="none"
        stroke={GOOSE.beakDark}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="113" cy="88" rx="4" ry="1.6" fill={GOOSE.white} opacity="0.45" />
    </g>
  );
}

/* ---------------- ปีก / ตีน ---------------- */

const WING_LEFT =
  "M80 128 C60 130 44 150 44 172 C44 180 52 183 56 177 C58 185 68 187 71 179 C75 185 85 183 83 173 C85 158 87 140 80 128 Z";

/** ปีก (วาดฝั่งซ้าย แล้วกลับด้านเป็นฝั่งขวา) — จุดหมุนไหล่ (80,130)/(160,130) */
export function Wing({ side }: { side: "left" | "right" }) {
  const g = (
    <g>
      <path d={WING_LEFT} fill={GOOSE.body} {...LINE} strokeWidth={4} />
      <path d="M58 160 C62 168 64 172 66 176" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </g>
  );
  return side === "left" ? g : <g transform="translate(240 0) scale(-1 1)">{g}</g>;
}

const FOOT_LEFT =
  "M101 204 L86 221 C81 227 87 231 91 228 C93 233 100 233 102 228 C105 233 113 232 112 226 L109 204 Z";

/** ตีนส้มแบน — จุดหมุนข้อเท้า (104,206)/(136,206) */
export function Foot({ side }: { side: "left" | "right" }) {
  const g = <path d={FOOT_LEFT} fill={GOOSE.beak} stroke={INK} strokeWidth="3.6" strokeLinejoin="round" />;
  return side === "left" ? g : <g transform="translate(240 0) scale(-1 1)">{g}</g>;
}

/* ---------------- ลูกห่าน ---------------- */

/** ขนฟูบนหัวลูกห่าน */
export function Tuft() {
  return (
    <path
      d="M112 38 C108 26 118 22 121 32 C122 22 133 22 129 36"
      fill="none"
      stroke={INK}
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** เปลือกไข่ครึ่งล่าง (ลูกห่านเพิ่งฟัก) */
export function Eggshell() {
  return (
    <g strokeLinejoin="round">
      <path
        d="M50 168 L64 154 L78 168 L93 152 L108 168 L122 152 L136 168 L151 152 L165 168 L178 155 L190 168 C194 206 160 226 120 226 C80 226 46 206 50 168 Z"
        fill="#fff6e3"
        stroke={INK}
        strokeWidth="4.5"
      />
      <ellipse cx="86" cy="196" rx="6" ry="4" fill={GOOSE.khaki} />
      <ellipse cx="152" cy="204" rx="8" ry="5" fill={GOOSE.khaki} />
      <ellipse cx="126" cy="188" rx="4" ry="3" fill={GOOSE.khaki} />
    </g>
  );
}

/* ---------------- มุมมองด้านข้าง (ท่าเดิน) ---------------- */

export const BODY_SIDE =
  "M150 38 C171 38 184 54 183 74 C182 90 174 99 168 106 C178 120 188 142 186 166 C184 196 158 214 120 214 C88 214 62 204 54 186 C49 175 46 163 38 154 C51 151 58 147 63 140 C74 122 96 116 112 112 C118 101 116 89 118 76 C121 54 132 38 150 38 Z";

export function SideBody() {
  return (
    <g>
      <path d={BODY_SIDE} fill={GOOSE.body} {...LINE} />
      <path d="M176 150 C184 176 172 202 144 210 C164 196 174 176 176 150 Z" fill={GOOSE.shade} />
    </g>
  );
}

export function SideFace({ eyes = "open" }: { eyes?: "open" | "happy" }) {
  return (
    <g>
      {eyes === "happy" ? (
        <path d="M161 70 Q167 63 173 70" fill="none" stroke={GOOSE.eye} strokeWidth="3.4" strokeLinecap="round" />
      ) : (
        <g>
          <ellipse cx="167" cy="68" rx="4.4" ry="5.6" fill={GOOSE.eye} />
          <circle cx="168.4" cy="65.8" r="1.5" fill={GOOSE.white} />
        </g>
      )}
      <ellipse cx="166" cy="84" rx="8" ry="5.4" fill={GOOSE.cheek} opacity="0.95" />
      <path
        d="M176 72 C192 69 204 75 202 83 C200 90 188 91 177 88 C174 83 174 77 176 72 Z"
        fill={GOOSE.beak}
        stroke={INK}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M180 82 C188 84 196 84 200 82" fill="none" stroke={GOOSE.beakDark} strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

const SIDE_WING =
  "M128 134 C108 128 82 138 74 156 C70 166 76 174 84 170 C86 178 96 180 100 174 C104 180 114 180 116 172 C130 168 140 148 128 134 Z";

export function SideWing() {
  return <path d={SIDE_WING} fill={GOOSE.body} {...LINE} strokeWidth={4} />;
}

/** ตีนด้านข้าง */
export function SideFoot({ x }: { x: number }) {
  return (
    <path
      d={`M${x - 4} 204 L${x - 6} 222 L${x + 16} 225 C${x + 21} 224 ${x + 20} 218 ${x + 15} 216 L${x + 5} 204 Z`}
      fill={GOOSE.beak}
      stroke={INK}
      strokeWidth="3.6"
      strokeLinejoin="round"
    />
  );
}
