"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, Minus, Plus } from "lucide-react";
import type { PickupPoint } from "@/lib/data";
import { cn } from "@/lib/utils";

/**
 * แผนที่ มจธ. บางมด (OpenStreetMap tiles) — ล็อกไว้ในพื้นที่มหาวิทยาลัย เลื่อน/ซูมออกนอกมอไม่ได้
 * ไม่ใช้ไลบรารีแผนที่: วางรูป tile เอง + ลากด้วย pointer + จำกัดขอบ
 * ระยะทางจากตำแหน่งจริงของผู้ใช้ (GPS) อัปเดตต่อเนื่องหลังผู้ใช้กดเปิดเอง
 */

/** ขอบเขตวิทยาเขตบางมด (ใต้, ตะวันตก, เหนือ, ตะวันออก) */
export const CAMPUS = { south: 13.6474, west: 100.4898, north: 13.6553, east: 100.4978 };
const MIN_Z = 16;
const MAX_Z = 18;
const TILE = 256;

/** พิกัดจุดนัดรับ (จาก OpenStreetMap: โรงอาหาร CB2 หอสมุด หอพัก · ประตูหน้าและโรงยิมเป็นค่าประมาณ) */
export const PICKUP_COORDS: Record<string, { lat: number; lng: number; approx?: true }> = {
  "pp-canteen": { lat: 13.65085, lng: 100.49175 },
  "pp-lecture": { lat: 13.65147, lng: 100.49393 },
  "pp-library": { lat: 13.65301, lng: 100.49387 },
  "pp-dorm": { lat: 13.64915, lng: 100.4946 },
  "pp-gate": { lat: 13.6507, lng: 100.4962, approx: true },
  "pp-gym": { lat: 13.649, lng: 100.4928, approx: true },
};

const worldX = (lng: number, z: number) => ((lng + 180) / 360) * TILE * 2 ** z;
const worldY = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * TILE * 2 ** z;
};

/** ระยะทางเป็นเมตร (haversine) */
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** "350 ม. · เดิน ~5 นาที" / "1.2 กม. · เดิน ~15 นาที" (เดิน ~80 ม./นาที) */
export function distanceLabel(m: number): string {
  const d = m < 1000 ? `${Math.round(m / 10) * 10} ม.` : `${(m / 1000).toFixed(1)} กม.`;
  return `${d} · เดิน ~${Math.max(1, Math.round(m / 80))} นาที`;
}

export const inCampus = (p: { lat: number; lng: number }) => p.lat >= CAMPUS.south && p.lat <= CAMPUS.north && p.lng >= CAMPUS.west && p.lng <= CAMPUS.east;

export type GeoState = { status: "off" } | { status: "asking" } | { status: "on"; pos: { lat: number; lng: number }; accuracy: number } | { status: "error"; message: string };

/** ติดตามตำแหน่งผู้ใช้ต่อเนื่อง (watchPosition) — เริ่มเมื่อเรียก start() เท่านั้น */
export function useLiveLocation() {
  const [geo, setGeo] = useState<GeoState>({ status: "off" });
  const watch = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    },
    [],
  );
  const start = () => {
    if (!("geolocation" in navigator)) return setGeo({ status: "error", message: "เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง" });
    if (watch.current !== null) return;
    setGeo({ status: "asking" });
    watch.current = navigator.geolocation.watchPosition(
      (p) => setGeo({ status: "on", pos: { lat: p.coords.latitude, lng: p.coords.longitude }, accuracy: p.coords.accuracy }),
      (e) => {
        if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
        watch.current = null;
        setGeo({ status: "error", message: e.code === e.PERMISSION_DENIED ? "ไม่ได้อนุญาตให้ใช้ตำแหน่ง — เปิดสิทธิ์ตำแหน่งในเบราว์เซอร์แล้วลองใหม่" : "หาตำแหน่งไม่ได้ ลองใหม่อีกครั้ง" });
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  };
  return { geo, start };
}

export function CampusMap({
  points,
  selected,
  onPick,
  me,
  className,
}: {
  points: PickupPoint[];
  selected: string;
  onPick: (p: PickupPoint) => void;
  me?: { lat: number; lng: number } | null;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 340, h: 260 });
  const [z, setZ] = useState(17);
  // จุดกลางจอเป็นพิกัดจริง (คงที่เมื่อซูม)
  const [center, setCenter] = useState({ lat: 13.6509, lng: 100.4938 });
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ขอบมอในหน่วยพิกเซลของซูมนี้ → จำกัดจุดกลางให้จอไม่เลยขอบ
  const bx0 = worldX(CAMPUS.west, z);
  const bx1 = worldX(CAMPUS.east, z);
  const by0 = worldY(CAMPUS.north, z);
  const by1 = worldY(CAMPUS.south, z);
  const clampX = (x: number) => (bx1 - bx0 <= size.w ? (bx0 + bx1) / 2 : Math.min(bx1 - size.w / 2, Math.max(bx0 + size.w / 2, x)));
  const clampY = (y: number) => (by1 - by0 <= size.h ? (by0 + by1) / 2 : Math.min(by1 - size.h / 2, Math.max(by0 + size.h / 2, y)));
  const cx = clampX(worldX(center.lng, z));
  const cy = clampY(worldY(center.lat, z));
  const left = cx - size.w / 2;
  const top = cy - size.h / 2;

  const toLatLng = (x: number, y: number) => {
    const n = TILE * 2 ** z;
    const lng = (x / n) * 360 - 180;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
    return { lat, lng };
  };

  const tiles: { x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + size.w) / TILE); tx++)
    for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + size.h) / TILE); ty++) tiles.push({ x: tx, y: ty });

  const at = (p: { lat: number; lng: number }) => ({ x: worldX(p.lng, z) - left, y: worldY(p.lat, z) - top });
  const zoom = (d: number) => {
    setCenter(toLatLng(cx, cy));
    setZ((v) => Math.min(MAX_Z, Math.max(MIN_Z, v + d)));
  };
  const meAt = me && inCampus(me) ? at(me) : null;

  return (
    <div
      ref={box}
      className={cn("relative h-64 touch-none select-none overflow-hidden rounded-xl border border-line bg-cream-deep", className)}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, cx, cy };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        setCenter(toLatLng(clampX(d.cx - (e.clientX - d.x)), clampY(d.cy - (e.clientY - d.y))));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
      role="application"
      aria-label="แผนที่ มจธ. บางมด — ลากเพื่อเลื่อนดูภายในมหาวิทยาลัย"
    >
      {tiles.map((t) => (
        // eslint-disable-next-line @next/next/no-img-element -- tile แผนที่ OSM
        <img
          key={`${z}/${t.x}/${t.y}`}
          src={`https://tile.openstreetmap.org/${z}/${t.x}/${t.y}.png`}
          alt=""
          draggable={false}
          className="pointer-events-none absolute size-64 max-w-none"
          style={{ left: t.x * TILE - left, top: t.y * TILE - top }}
        />
      ))}
      {points.map((p, i) => {
        const c = PICKUP_COORDS[p.id];
        if (!c) return null;
        const { x, y } = at(c);
        const on = p.id === selected;
        return (
          <button
            key={p.id}
            type="button"
            aria-label={`เลือก ${p.name}`}
            aria-pressed={on}
            onClick={() => onPick(p)}
            className={cn(
              "absolute grid size-8 -translate-x-1/2 -translate-y-full place-items-center rounded-full rounded-br-none border border-ink/30 text-xs font-bold text-ink shadow-soft [transform-origin:bottom]",
              on ? "z-10 bg-orange-500 text-white" : "bg-white",
            )}
            style={{ left: x, top: y, rotate: "45deg" }}
            title={p.name}
          >
            <span style={{ rotate: "-45deg" }}>{i + 1}</span>
          </button>
        );
      })}
      {meAt ? (
        <span
          aria-label="ตำแหน่งของคุณ"
          role="img"
          className="absolute z-20 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-600 shadow-[0_0_0_6px_rgba(2,132,199,0.25)]"
          style={{ left: meAt.x, top: meAt.y }}
        />
      ) : null}
      <div className="absolute right-2 top-2 z-20 flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-soft">
        <button type="button" aria-label="ซูมเข้า" disabled={z >= MAX_Z} onClick={() => zoom(1)} className="grid size-9 place-items-center text-ink disabled:opacity-30">
          <Plus className="size-4" aria-hidden />
        </button>
        <button type="button" aria-label="ซูมออก" disabled={z <= MIN_Z} onClick={() => zoom(-1)} className="grid size-9 place-items-center border-t border-line text-ink disabled:opacity-30">
          <Minus className="size-4" aria-hidden />
        </button>
        {meAt ? (
          <button type="button" aria-label="ไปที่ตำแหน่งของฉัน" onClick={() => me && setCenter(me)} className="grid size-9 place-items-center border-t border-line text-sky-700">
            <LocateFixed className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <span className="absolute bottom-0 right-0 z-20 bg-white/85 px-1.5 text-[10px] text-ink-soft">© OpenStreetMap contributors</span>
    </div>
  );
}
