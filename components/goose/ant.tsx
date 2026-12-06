/**
 * มดน้อยคู่หู (แบกกล่อง) — ตามแผ่นออกแบบ: มดส้ม หัวโต หนวดสองเส้น ยิ้มแป้น
 * พิกัด local: (0,0) = จุดที่มดนั่ง (ก้น)
 */
import { GOOSE, INK } from "@/components/goose/palette";

const S = { stroke: INK, strokeWidth: 2.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

export function AntBuddy() {
  return (
    <g>
      {/* กล่องบนหลัง */}
      <g transform="rotate(-10 -12 -26)">
        <rect x="-26" y="-36" width="22" height="17" rx="2.5" fill={GOOSE.kraft} {...S} />
        <path d="M-26 -29 L-4 -29 M-15 -36 L-15 -29" stroke={GOOSE.kraftDark} strokeWidth="2" />
      </g>
      {/* ขา */}
      <g fill="none" {...S} strokeWidth={2.2}>
        <path d="M-6 -4 L-10 2" />
        <path d="M2 -4 L4 2" />
        <path d="M6 -12 C12 -12 14 -16 16 -20" />
      </g>
      {/* ท้อง + อก */}
      <ellipse cx="-8" cy="-8" rx="9" ry="7.5" fill={GOOSE.ant} {...S} />
      <ellipse cx="3" cy="-12" rx="5.5" ry="5" fill={GOOSE.ant} {...S} />
      {/* หัว */}
      <g>
        <path d="M8 -28 C6 -36 2 -40 -2 -40" fill="none" {...S} strokeWidth={2} />
        <path d="M16 -28 C18 -36 22 -40 26 -40" fill="none" {...S} strokeWidth={2} />
        <circle cx="-2" cy="-40" r="2.4" fill={GOOSE.ant} {...S} strokeWidth={1.8} />
        <circle cx="26" cy="-40" r="2.4" fill={GOOSE.ant} {...S} strokeWidth={1.8} />
        <circle cx="12" cy="-20" r="10" fill={GOOSE.ant} {...S} />
        <circle cx="8.5" cy="-21" r="1.7" fill={GOOSE.eye} />
        <circle cx="15.5" cy="-21" r="1.7" fill={GOOSE.eye} />
        <path d="M9 -16.5 Q12 -13.5 15 -16.5" fill="none" stroke={GOOSE.eye} strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="6" cy="-17" r="1.8" fill={GOOSE.cheek} />
        <circle cx="18" cy="-17" r="1.8" fill={GOOSE.cheek} />
      </g>
    </g>
  );
}
