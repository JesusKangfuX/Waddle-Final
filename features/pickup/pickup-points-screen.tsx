"use client";

import { Check, MapPin } from "lucide-react";
import { data, useQuery, type PickupPoint } from "@/lib/data";
import { toast } from "@/lib/toast";
import { ExampleTag } from "@/components/ui/example-tag";
import { FlowPage } from "@/components/ui/flow-page";
import { Notice } from "@/components/ui/notice";
import { ListSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** แผนที่ภาพวาดตัวอย่าง (แผนที่จริง MapLibre + OSM ในเฟส 7) */
function IllustratedMap({ points, selected }: { points: PickupPoint[]; selected: string }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-line bg-grass-100">
      <svg viewBox="0 0 100 70" className="block w-full" aria-hidden>
        <rect width="100" height="70" fill="var(--color-grass-100)" />
        <path d="M0 52 C20 48 30 58 50 54 S80 40 100 46" stroke="var(--color-cream-deep)" strokeWidth="5" fill="none" />
        <path d="M30 0 C32 20 26 40 34 70" stroke="var(--color-cream-deep)" strokeWidth="4" fill="none" />
        <path d="M60 0 C58 18 66 30 64 70" stroke="var(--color-cream-deep)" strokeWidth="3.5" fill="none" />
        <ellipse cx="86" cy="18" rx="10" ry="6" fill="var(--color-sky-300)" stroke="var(--color-ink)" strokeWidth="0.6" />
        {[
          [18, 12, 12, 8],
          [40, 8, 14, 9],
          [70, 34, 10, 8],
          [42, 36, 12, 8],
          [76, 56, 14, 9],
        ].map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} rx="2" fill="var(--color-white)" stroke="var(--color-ink)" strokeWidth="0.6" />
        ))}
        {[8, 22, 54, 90, 12].map((x, i) => (
          <circle key={i} cx={x} cy={[30, 62, 24, 40, 44][i]} r="3" fill="var(--color-grass-500)" stroke="var(--color-ink)" strokeWidth="0.5" />
        ))}
      </svg>
      {points.map((p, i) => (
        <span
          key={p.id}
          className={cn(
            "absolute grid size-8 -translate-x-1/2 -translate-y-full place-items-center rounded-full rounded-br-none border border-line text-xs font-bold text-ink [transform-origin:bottom]",
            p.id === selected ? "z-10 bg-orange-500 shadow-pop-sm" : "bg-white",
          )}
          style={{ left: `${p.mapX}%`, top: `${p.mapY}%`, rotate: "45deg" }}
          title={p.name}
        >
          <span style={{ rotate: "-45deg" }}>{i + 1}</span>
        </span>
      ))}
      <ExampleTag className="absolute left-2 top-2" label="แผนที่ตัวอย่าง" />
    </div>
  );
}

/** U4 จุดนัดรับ — เลือกค่าเริ่มต้นสำหรับงานใหม่ */
export function PickupPointsScreen() {
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const selected = cart?.pickupPointId ?? "";

  return (
    <FlowPage title="จุดนัดรับ" subtitle="ส่งที่จุดนัดรับปลอดภัยกว่า">
      {points ? <IllustratedMap points={points} selected={selected} /> : null}
      <Notice tone="warn" title="ตำแหน่งยังเป็นตัวอย่าง">
        รายชื่อและพิกัดจริงต้องยืนยันกับทีมโครงงาน แผนที่จริงจะใช้ MapLibre + OpenStreetMap ในเฟส 7
      </Notice>
      {points ? (
        <ul className="flex flex-col gap-2">
          {points.map((p, i) => {
            const on = p.id === selected;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={async () => {
                    await data.setCartPickup(p.id);
                    toast(`ตั้ง “${p.name}” เป็นค่าเริ่มต้นแล้ว`, "success");
                  }}
                  className={cn(
                    "flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 py-2 text-left",
                    on ? "border-orange-500 bg-orange-50 shadow-pop-sm" : "border-line bg-white",
                  )}
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border border-line font-bold", on ? "bg-orange-500" : "bg-white")}>
                    {i + 1}
                  </span>
                  <span className="flex-1">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="flex items-center gap-1 text-sm text-ink-muted">
                      <MapPin className="size-3.5" aria-hidden /> {p.area} · {p.hint}
                    </span>
                  </span>
                  {on ? (
                    <span className="flex items-center gap-1 text-sm font-semibold text-ink">
                      <Check className="size-4" strokeWidth={3} aria-hidden /> ค่าเริ่มต้น
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <ListSkeleton rows={4} />
      )}
    </FlowPage>
  );
}
