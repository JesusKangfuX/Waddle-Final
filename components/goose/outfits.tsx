/*
 * ชุด/พร็อพของห่านน้อย (viewBox 0 0 240 240) — ตามแผ่นออกแบบ Goose.png
 * แต่ละชุดแบ่งเป็นชั้น: back (หลังตัว) · body (บนตัว) · head (บนหัว) · feet (แทนตีน)
 */
import { GOOSE, INK } from "@/components/goose/palette";
import type { GooseOutfit } from "@/components/goose/states";

const S = { stroke: INK, strokeWidth: 3.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

function Heart({ x, y, s = 1, fill = GOOSE.white }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 3 C-5 -2 -4 -6 -1.5 -6 C-0.4 -6 0 -5 0 -4 C0 -5 0.4 -6 1.5 -6 C4 -6 5 -2 0 3 Z"
      fill={fill}
    />
  );
}

/* ---------------- หมวก ---------------- */

/** หมวกบักเก็ตสีเหลือง (ชุดกันฝน / ชุดนักเรียน) */
function BucketHat({ band }: { band?: string }) {
  return (
    <g>
      <path d="M84 54 C82 22 158 22 156 54 Z" fill={GOOSE.yellow} {...S} />
      {band ? <path d="M85 46 C104 42 136 42 155 46 L156 54 C136 50 104 50 84 54 Z" fill={band} /> : null}
      <path d="M62 58 C62 47 178 47 178 58 C178 67 62 67 62 58 Z" fill={GOOSE.yellow} {...S} />
      <path d="M78 58 C100 62 140 62 162 58" fill="none" stroke={GOOSE.yellowDark} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M98 30 C104 27 112 26 118 26" fill="none" stroke={GOOSE.white} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
    </g>
  );
}

/** หมวกซาฟารี (เที่ยวธรรมชาติ) */
function PithHelmet() {
  return (
    <g>
      <path d="M82 56 C80 20 160 20 158 56 Z" fill={GOOSE.khaki} {...S} />
      <path d="M83 47 C102 43 138 43 157 47 L158 55 C138 51 102 51 82 55 Z" fill={GOOSE.khakiDark} />
      <path d="M64 60 C64 50 176 50 176 60 C176 68 64 68 64 60 Z" fill={GOOSE.khaki} {...S} />
      <circle cx="120" cy="24" r="4" fill={GOOSE.khakiDark} stroke={INK} strokeWidth="2.6" />
      <path d="M100 32 C106 28 112 27 118 27" fill="none" stroke={GOOSE.white} strokeWidth="3" strokeLinecap="round" opacity="0.55" />
    </g>
  );
}

/** หมวกหนังนักบิน + แว่นกันลม (นักผจญภัย) */
function AviatorCap() {
  return (
    <g>
      {/* ที่ปิดหู */}
      <path d="M79 64 C71 80 72 98 82 106 C89 101 90 84 88 66 Z" fill={GOOSE.brown} {...S} />
      <path d="M161 64 C169 80 168 98 158 106 C151 101 150 84 152 66 Z" fill={GOOSE.brown} {...S} />
      <path d="M77 70 C74 40 96 26 120 26 C144 26 166 40 163 70 C148 61 92 61 77 70 Z" fill={GOOSE.brown} {...S} />
      <path d="M120 28 L120 60" stroke={GOOSE.brownDark} strokeWidth="2.4" strokeLinecap="round" />
      {/* สายแว่น */}
      <path d="M78 56 C98 49 142 49 162 56" fill="none" stroke={GOOSE.brownDark} strokeWidth="6" strokeLinecap="round" />
      {[104, 136].map((x) => (
        <g key={x}>
          <circle cx={x} cy="49" r="11" fill={GOOSE.lens} stroke={GOOSE.brass} strokeWidth="4.5" />
          <circle cx={x} cy="49" r="13.2" fill="none" stroke={INK} strokeWidth="2.2" />
          <path d={`M${x - 5} 46 Q${x - 3} 42 ${x + 1} 41`} fill="none" stroke={GOOSE.white} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

/** ผ้าคลุมหัวสีเหลืองลายหัวใจ + โบว์ส้ม */
function Headscarf() {
  return (
    <g>
      <path
        fillRule="evenodd"
        d="M120 20 C163 20 180 56 175 92 C173 112 182 128 192 142 C172 153 150 147 140 138 L100 138 C90 147 68 153 48 142 C58 128 67 112 65 92 C60 56 77 20 120 20 Z M120 50 C146 50 157 70 155 92 C153 112 139 123 120 123 C101 123 87 112 85 92 C83 70 94 50 120 50 Z"
        fill={GOOSE.yellow}
        {...S}
      />
      {[
        [98, 34],
        [142, 33],
        [120, 28],
        [72, 70],
        [168, 70],
        [70, 108],
        [170, 108],
        [60, 136],
        [180, 136],
        [82, 126],
        [158, 126],
      ].map(([x, y]) => (
        <Heart key={`${x}-${y}`} x={x} y={y} s={1.1} />
      ))}
      {/* โบว์ใต้คาง */}
      <g {...S} strokeWidth={3}>
        <path d="M118 131 L110 152 L116 149 L119 156 L121 133" fill={GOOSE.beak} />
        <path d="M122 131 L130 152 L124 149 L121 156 L119 133" fill={GOOSE.beak} />
        <path d="M120 130 C104 116 92 124 97 133 C101 142 113 138 120 130 Z" fill={GOOSE.beak} />
        <path d="M120 130 C136 116 148 124 143 133 C139 142 127 138 120 130 Z" fill={GOOSE.beak} />
        <circle cx="120" cy="130" r="5" fill={GOOSE.beak} />
      </g>
    </g>
  );
}

/* ---------------- บนตัว ---------------- */

function RainStrings() {
  return (
    <g fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round">
      <path d="M70 62 C74 86 92 106 114 110" />
      <path d="M170 62 C166 86 148 106 126 110" />
      <path d="M120 110 C114 104 108 108 112 112 C115 115 119 112 120 110 C121 112 125 115 128 112 C132 108 126 104 120 110 Z" fill={GOOSE.yellow} />
    </g>
  );
}

/** ปกเสื้อกะลาสีสีเขียว (นักผจญภัย) */
function SailorCollar() {
  return (
    <g>
      <path
        d="M80 117 C94 129 108 132 120 132 C132 132 146 129 160 117 C166 128 162 141 150 147 L120 157 L90 147 C78 141 74 128 80 117 Z"
        fill={GOOSE.green}
        {...S}
      />
      <path d="M86 128 C96 136 108 139 120 139 C132 139 144 136 154 128" fill="none" stroke={GOOSE.white} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M112 133 L128 133 L124 152 L116 152 Z" fill={GOOSE.greenDark} {...S} strokeWidth={3} />
    </g>
  );
}

/** ผ้าพันคอสีแดงลายดาว (เที่ยวธรรมชาติ) */
function Bandana() {
  return (
    <g>
      <path d="M80 116 C100 127 140 127 160 116 C159 125 151 131 143 135 L120 162 L97 135 C89 131 81 125 80 116 Z" fill={GOOSE.red} {...S} />
      {[
        [104, 130],
        [120, 134],
        [136, 130],
        [112, 144],
        [128, 144],
        [120, 154],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill={GOOSE.white} />
      ))}
    </g>
  );
}

/** สายเป้ + ม้วนเสื่อด้านหลัง */
function BackpackRoll() {
  return (
    <g>
      <rect x="146" y="100" width="58" height="26" rx="13" fill={GOOSE.green} {...S} />
      <path d="M162 101 L162 125 M188 101 L188 125" stroke={GOOSE.greenDark} strokeWidth="3" />
    </g>
  );
}

/** เสื้อนักเรียนสีฟ้า + โบว์เหลือง + กระเป๋าสะพาย */
function StudentShirt() {
  return (
    <g>
      <path
        d="M79 121 C96 128 144 128 161 121 C175 133 184 150 185 166 C164 178 76 178 55 166 C56 150 65 133 79 121 Z"
        fill={GOOSE.sky}
        {...S}
      />
      <path d="M104 124 L120 138 L109 143 Z" fill={GOOSE.white} {...S} strokeWidth={2.6} />
      <path d="M136 124 L120 138 L131 143 Z" fill={GOOSE.white} {...S} strokeWidth={2.6} />
      <g {...S} strokeWidth={2.6}>
        <path d="M120 134 L106 127 L106 141 Z" fill={GOOSE.yellow} />
        <path d="M120 134 L134 127 L134 141 Z" fill={GOOSE.yellow} />
        <circle cx="120" cy="134" r="3.6" fill={GOOSE.yellowDark} />
      </g>
    </g>
  );
}

function Satchel() {
  return (
    <g>
      <path d="M158 122 C140 146 108 168 78 182" fill="none" stroke={GOOSE.bag} strokeWidth="5" strokeLinecap="round" />
      <path d="M158 122 C140 146 108 168 78 182" fill="none" stroke={INK} strokeWidth="1.6" strokeLinecap="round" opacity="0.4" />
      <rect x="56" y="172" width="38" height="28" rx="7" fill={GOOSE.bag} {...S} />
      <path d="M56 180 C64 188 86 188 94 180" fill="none" stroke={INK} strokeWidth="2.6" />
      <circle cx="75" cy="186" r="2.6" fill={GOOSE.yellow} />
    </g>
  );
}

/* ---------------- แทนตีน ---------------- */

function Boot({ side }: { side: "left" | "right" }) {
  const g = (
    <g>
      <path d="M88 196 L88 222 C88 229 94 231 101 231 L114 231 C120 231 120 224 113 222 L111 196 Z" fill={GOOSE.yellow} {...S} />
      <path d="M88 202 L111 202" stroke={GOOSE.yellowDark} strokeWidth="3" />
    </g>
  );
  return side === "left" ? g : <g transform="translate(240 0) scale(-1 1)">{g}</g>;
}

/* ---------------- รวมเป็นชั้น ---------------- */

export function OutfitBack({ outfit }: { outfit: GooseOutfit }) {
  if (outfit === "explorer") return <BackpackRoll />;
  return null;
}

export function OutfitBody({ outfit }: { outfit: GooseOutfit }) {
  switch (outfit) {
    case "aviator":
      return <SailorCollar />;
    case "explorer":
      return <Bandana />;
    case "student":
      return <StudentShirt />;
    default:
      return null;
  }
}

/** ของที่อยู่หน้าปีก (สายกระเป๋า เชือกหมวก) */
export function OutfitFront({ outfit }: { outfit: GooseOutfit }) {
  if (outfit === "student") return <Satchel />;
  if (outfit === "rain") return <RainStrings />;
  return null;
}

/** หัวโตขึ้นตามสัดส่วนชิบิ → ขยายหมวกรอบจุด (120,60) */
export function OutfitHead({ outfit }: { outfit: GooseOutfit }) {
  const inner = <OutfitHeadInner outfit={outfit} />;
  return <g transform="translate(120 60) scale(1.1) translate(-120 -60)">{inner}</g>;
}

function OutfitHeadInner({ outfit }: { outfit: GooseOutfit }) {
  switch (outfit) {
    case "rain":
      return <BucketHat />;
    case "student":
      return <BucketHat band={GOOSE.bag} />;
    case "explorer":
      return <PithHelmet />;
    case "aviator":
      return <AviatorCap />;
    case "scarf":
      return <Headscarf />;
    default:
      return null;
  }
}

export function hasBoots(outfit: GooseOutfit) {
  return outfit === "rain";
}

export function Boots() {
  return (
    <>
      <Boot side="left" />
      <Boot side="right" />
    </>
  );
}

/** ความสูงยอดหัว/หมวก (ใช้วางมดคู่หู) */
export function headTop(outfit: GooseOutfit, baby: boolean) {
  if (outfit === "none") return baby ? 24 : 31;
  return 18;
}

/* ---------------- พร็อพ ---------------- */

export function ParcelBox() {
  return (
    <g>
      <rect x="92" y="130" width="56" height="44" rx="5" fill={GOOSE.kraft} {...S} />
      <path d="M92 144 L148 144" stroke={GOOSE.kraftDark} strokeWidth="3" />
      <path d="M114 130 L114 144 M126 130 L126 144" stroke={GOOSE.kraftDark} strokeWidth="3" />
    </g>
  );
}

export function Coin({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r="11" fill={GOOSE.yellow} stroke={INK} strokeWidth="3" />
      <text x={x} y={y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={GOOSE.brownDark}>
        ฿
      </text>
    </g>
  );
}

export { Heart };
