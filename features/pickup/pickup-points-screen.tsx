"use client";

import { Check, LocateFixed, MapPin, Navigation } from "lucide-react";
import { data, useQuery, type PickupPoint } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { FlowPage } from "@/components/ui/flow-page";
import { Notice } from "@/components/ui/notice";
import { ListSkeleton } from "@/components/ui/skeleton";
import { CampusMap, distanceLabel, distanceM, inCampus, PICKUP_COORDS, useLiveLocation } from "@/features/pickup/campus-map";
import { cn } from "@/lib/utils";

/** U4 จุดนัดรับ — แผนที่ มจธ. (ล็อกในมอ) + ระยะทางจากตำแหน่งจริงแบบเรียลไทม์ · เลือกค่าเริ่มต้นสำหรับงานใหม่ */
export function PickupPointsScreen() {
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const selected = cart?.pickupPointId ?? "";
  const { geo, start } = useLiveLocation();
  const me = geo.status === "on" ? geo.pos : null;
  const pick = async (p: PickupPoint) => {
    await data.setCartPickup(p.id);
    toast(`ตั้ง “${p.name}” เป็นค่าเริ่มต้นแล้ว`, "success");
  };
  const distOf = (p: PickupPoint) => {
    const c = PICKUP_COORDS[p.id];
    return me && c ? distanceM(me, c) : null;
  };
  const sel = points?.find((p) => p.id === selected);
  const selDist = sel ? distOf(sel) : null;

  return (
    <FlowPage title="จุดนัดรับ" subtitle="ส่งที่จุดนัดรับปลอดภัยกว่า">
      {points ? <CampusMap points={points} selected={selected} onPick={(p) => void pick(p)} me={me} /> : null}
      <p className="-mt-1 text-sm text-ink-muted">แผนที่ล็อกไว้เฉพาะในมอ · แตะหมุดหรือรายการด้านล่างเพื่อตั้งเป็นจุดส่งค่าเริ่มต้น</p>

      {/* ระยะทางเรียลไทม์: เปิดเมื่อผู้ใช้กดเอง (ขอสิทธิ์ตำแหน่งตอนนั้น) */}
      {geo.status === "on" ? (
        <div role="status" aria-live="polite" className="flex items-start gap-3 rounded-2xl bg-sky-100 p-3 text-sm">
          <LocateFixed className="mt-0.5 size-5 shrink-0 text-sky-700" aria-hidden />
          <span className="min-w-0 flex-1 text-ink-soft">
            {sel && selDist !== null ? (
              <span className="flex flex-wrap gap-x-1.5 font-semibold text-ink">
                <span>{`จุดที่เลือก: ${sel.name}`}</span>
                <span className="text-sky-700">{distanceLabel(selDist)}</span>
              </span>
            ) : (
              <span className="block font-semibold text-ink">กำลังติดตามตำแหน่งของคุณ</span>
            )}
            {inCampus(geo.pos) ? `อัปเดตตามที่คุณเดิน · แม่นยำ ±${Math.round(geo.accuracy)} ม.` : "ตอนนี้คุณอยู่นอก มจธ. · ระยะทางนับเป็นเส้นตรง"}
          </span>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <Button variant="secondary" loading={geo.status === "asking"} onClick={start}>
            <LocateFixed aria-hidden /> ดูระยะทางจากตำแหน่งของฉัน
          </Button>
          {geo.status === "error" ? (
            <p role="alert" className="text-sm text-red-700">
              {geo.message}
            </p>
          ) : (
            <p className="text-center text-xs text-ink-muted">ใช้ตำแหน่งเฉพาะในเครื่องคุณ ไม่ส่งให้ใคร</p>
          )}
        </div>
      )}

      {points ? (
        <ul className="flex flex-col gap-2">
          {points.map((p, i) => {
            const on = p.id === selected;
            const c = PICKUP_COORDS[p.id];
            const d = distOf(p);
            return (
              // P-14: ลิงก์ "นำทาง" อยู่ในการ์ดเดียวกับจุดนัดรับ (เดิมลอยอยู่ใต้การ์ด) และสูงพอให้นิ้วกดง่าย
              <li key={p.id} className={cn("overflow-hidden rounded-xl border", on ? "border-orange-500 bg-orange-50 shadow-pop-sm" : "border-line bg-white")}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => void pick(p)}
                  className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left"
                >
                  <span className={cn("grid size-9 shrink-0 place-items-center rounded-full border border-line font-bold", on ? "bg-orange-500 text-white" : "bg-white")}>{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{p.name}</span>
                    <span className="flex items-center gap-1 text-sm text-ink-muted">
                      <MapPin className="size-3.5 shrink-0" aria-hidden /> {p.area} · {p.hint}
                    </span>
                    {d !== null ? <span className="block text-sm font-semibold text-sky-700">{distanceLabel(d)}</span> : null}
                  </span>
                  {on ? (
                    <span className="flex items-center gap-1 text-sm font-semibold text-ink">
                      <Check className="size-4" strokeWidth={3} aria-hidden /> ค่าเริ่มต้น
                    </span>
                  ) : null}
                </button>
                {c ? (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=walking`}
                    target="_blank"
                    rel="noreferrer"
                    className="-mt-1 mb-1.5 ml-16 inline-flex min-h-10 items-center gap-1 rounded-full pr-2 text-sm font-semibold text-orange-700 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50"
                  >
                    <Navigation className="size-3.5" aria-hidden /> นำทาง{c.approx ? " (ตำแหน่งโดยประมาณ)" : ""}
                  </a>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <ListSkeleton rows={4} />
      )}
      <Notice tone="info" title="ตำแหน่งจุดนัดรับ">
        หมุดอ้างอิงตำแหน่งอาคารจาก OpenStreetMap · ระยะทางเป็นเส้นตรง เวลาเดินโดยประมาณ
      </Notice>
    </FlowPage>
  );
}
