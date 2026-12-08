"use client";

import { data, useMutation, useQuery, type Gig } from "@/lib/data";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Bike, BriefcaseBusiness } from "lucide-react";

/** เปิดรับงานในมอ / บริการฟรีแลนซ์อยู่ไหม — ใช้บอกบนหน้าแรกโหมดรับงานเมื่อมีอันไหนปิดอยู่ */
export function useAvailability() {
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: gigs } = useQuery(me ? `gigs:owner:${me.id}:all` : null, () => data.listGigs({ ownerId: me?.id, includePaused: true }));
  const total = gigs?.length ?? 0;
  const live = (gigs ?? []).filter((g) => g.status !== "paused").length;
  return { ready: Boolean(session && gigs), online: session?.antOnline ?? false, gigs: gigs ?? ([] as Gig[]), total, live };
}

/**
 * สถานะรับงาน (D-058 → D-095: ย้ายจากหน้าแรกโหมดรับงานมาอยู่หน้าตั้งค่า)
 * งานในมอ = ออนไลน์รับงาน (มีงานใหม่แจ้งเตือน) · งานฟรีแลนซ์ = เปิดรับ/พักทุกบริการ (พักทีละบริการได้ที่ บริการของฉัน)
 */
export function AvailabilitySettings() {
  const setStatus = useMutation(data.setGigStatus);
  const { online, gigs, total, live } = useAvailability();
  const gigsOpen = live > 0;
  return (
    <section aria-labelledby="availability" className="flex flex-col gap-2">
      <h2 id="availability" className="px-1 text-sm font-semibold text-ink-muted">
        สถานะรับงาน
      </h2>
      <Card className="flex flex-col">
        <label htmlFor="ant-online" className="flex min-h-16 cursor-pointer items-center gap-3 px-4 py-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-deep">
            <Bike className={cn("size-5", online ? "text-ink" : "text-ink-muted")} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">งานในมอ · {online ? "เปิดรับ" : "ปิดรับ"}</span>
            <span className="block text-sm text-ink-muted">{online ? "มีงานใหม่จะแจ้งเตือน · กดรับ/เสนอราคาได้" : "ไม่แจ้งเตือน · บอร์ดดูได้อย่างเดียว"}</span>
          </span>
          <Switch id="ant-online" checked={online} onCheckedChange={(v) => data.setAntOnline(v)} aria-label={online ? "กำลังรับงานในมอ — แตะเพื่อปิด" : "ปิดรับงานในมอ — แตะเพื่อเปิด"} />
        </label>
        <label htmlFor="gigs-open" className={cn("flex min-h-16 items-center gap-3 border-t border-line px-4 py-3", total ? "cursor-pointer" : "opacity-60")}>
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cream-deep">
            <BriefcaseBusiness className={cn("size-5", gigsOpen ? "text-ink" : "text-ink-muted")} aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">งานฟรีแลนซ์ · {total ? (gigsOpen ? "เปิดรับ" : "พักทั้งหมด") : "ยังไม่มีบริการ"}</span>
            <span className="block text-sm text-ink-muted">
              {total ? (gigsOpen ? `ลูกค้าเห็น ${live} จาก ${total} บริการ · พักทีละบริการได้ที่ บริการของฉัน` : "ลูกค้าไม่เห็นบริการของคุณ") : "เปิดบริการแล้วเปิด/ปิดรับได้ที่นี่"}
            </span>
          </span>
          <Switch
            id="gigs-open"
            checked={gigsOpen}
            disabled={!total || setStatus.pending}
            onCheckedChange={async (v) => {
              for (const g of gigs) {
                if ((g.status !== "paused") !== v) await setStatus.mutate(g.id, v ? "active" : "paused");
              }
              toast(v ? "เปิดรับงานฟรีแลนซ์แล้ว ลูกค้าเห็นบริการของคุณ" : "พักทุกบริการแล้ว ลูกค้าจะไม่เห็นในรายการ", "info");
            }}
            aria-label={gigsOpen ? "เปิดรับงานฟรีแลนซ์อยู่ — แตะเพื่อพักทุกบริการ" : "พักงานฟรีแลนซ์อยู่ — แตะเพื่อเปิดรับ"}
          />
        </label>
      </Card>
    </section>
  );
}
