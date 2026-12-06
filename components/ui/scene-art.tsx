import { cn } from "@/lib/utils";

/**
 * ฉากการ์ตูนผจญภัย: ฟ้าสด เนินหญ้า แสงอุ่น — วาดใหม่ทั้งหมด (ไม่อ้างอิงสถานที่/ตราจริง)
 * ใช้เฉพาะหัวหน้า แบนเนอร์ และหน้าต้อนรับ (DESIGN.md §1)
 */
export function SceneArt({
  className,
  variant = "day",
  showPath = true,
}: {
  className?: string;
  variant?: "day" | "sunset";
  showPath?: boolean;
}) {
  const skyTop = variant === "sunset" ? "var(--color-orange-100)" : "var(--color-sky-300)";
  const skyBottom = variant === "sunset" ? "var(--color-sun-100)" : "var(--color-sky-100)";
  return (
    <svg
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
      focusable="false"
      className={cn("block", className)}
    >
      <defs>
        <linearGradient id="mh-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyBottom} />
        </linearGradient>
        <radialGradient id="mh-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="var(--color-sun-100)" stopOpacity="0.95" />
          <stop offset="1" stopColor="var(--color-sun-100)" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="400" height="240" fill="url(#mh-sky)" />
      <circle cx="338" cy="52" r="120" fill="url(#mh-glow)" />

      {/* ตะวัน */}
      <g stroke="var(--color-ink)" strokeWidth="3" strokeLinecap="round">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="338"
            y1="18"
            x2="338"
            y2="10"
            transform={`rotate(${deg} 338 52)`}
            stroke="var(--color-sun-700)"
            strokeWidth="3.5"
          />
        ))}
        <circle cx="338" cy="52" r="24" fill="var(--color-sun-400)" />
        <circle cx="330" cy="45" r="7" fill="var(--color-sun-100)" stroke="none" opacity="0.8" />
      </g>

      {/* เมฆ */}
      <g className="animate-[mh-drift_38s_ease-in-out_infinite_alternate] motion-reduce:animate-none">
        <Cloud x={22} y={20} s={1} />
      </g>
      <g className="animate-[mh-drift_46s_ease-in-out_infinite_alternate-reverse] motion-reduce:animate-none">
        <Cloud x={196} y={12} s={0.72} />
      </g>
      <g className="animate-[mh-drift_30s_ease-in-out_infinite_alternate] motion-reduce:animate-none">
        <Cloud x={118} y={74} s={0.5} />
      </g>

      {/* เนินไกล */}
      <path
        d="M-4 176 C40 142 92 134 142 154 C182 170 212 162 252 144 C302 122 352 132 404 152 L404 244 L-4 244 Z"
        fill="var(--color-grass-300)"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* บ้านเล็กบนเนิน (ทั่วไป ไม่อิงอาคารจริง) */}
      <g stroke="var(--color-ink)" strokeWidth="2.5" strokeLinejoin="round">
        <rect x="282" y="122" width="30" height="22" rx="3" fill="var(--color-white)" />
        <path d="M278 124 L297 108 L316 124 Z" fill="var(--color-orange-500)" />
        <rect x="292" y="131" width="9" height="13" rx="2" fill="var(--color-sky-300)" />
        <line x1="297" y1="108" x2="297" y2="96" />
        <path d="M297 96 L309 100 L297 104 Z" fill="var(--color-sun-400)" />
      </g>
      {/* ต้นไม้ */}
      <g stroke="var(--color-ink)" strokeWidth="2.5">
        <rect x="78" y="134" width="6" height="16" rx="2" fill="var(--color-orange-700)" />
        <circle cx="81" cy="128" r="13" fill="var(--color-grass-500)" />
        <rect x="352" y="128" width="5" height="14" rx="2" fill="var(--color-orange-700)" />
        <circle cx="354.5" cy="123" r="10" fill="var(--color-grass-500)" />
      </g>

      {/* เนินใกล้ */}
      <path
        d="M-4 204 C60 174 124 170 192 190 C252 206 322 192 404 176 L404 244 L-4 244 Z"
        fill="var(--color-grass-500)"
        stroke="var(--color-ink)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {showPath ? (
        <g fill="none" strokeLinecap="round">
          <path d="M150 246 C168 226 214 220 226 206 C232 198 224 194 212 192" stroke="var(--color-ink)" strokeWidth="17" />
          <path d="M150 246 C168 226 214 220 226 206 C232 198 224 194 212 192" stroke="var(--color-cream-deep)" strokeWidth="11" />
        </g>
      ) : null}
      {/* ดอกไม้ + หญ้า */}
      <g stroke="var(--color-ink)" strokeWidth="2">
        <circle cx="46" cy="214" r="4.5" fill="var(--color-sun-400)" />
        <circle cx="62" cy="222" r="4" fill="var(--color-cheek)" />
        <circle cx="318" cy="212" r="4.5" fill="var(--color-white)" />
        <circle cx="366" cy="204" r="4" fill="var(--color-sun-400)" />
      </g>
      <g fill="none" stroke="var(--color-ink)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M100 222 l4 -8 l4 8" />
        <path d="M262 218 l4 -8 l4 8" />
        <path d="M24 232 l3 -6 l3 6" />
      </g>
    </svg>
  );
}

function Cloud({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M12 44 C0 44 0 26 14 24 C14 10 32 4 42 14 C48 0 72 0 78 16 C92 12 104 22 98 34 C108 36 108 44 98 44 Z"
      fill="var(--color-white)"
      stroke="var(--color-ink)"
      strokeWidth={3 / s}
      strokeLinejoin="round"
    />
  );
}
