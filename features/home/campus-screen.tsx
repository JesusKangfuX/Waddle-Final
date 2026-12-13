"use client";

import Link from "next/link";
import { data, useQuery } from "@/lib/data";
import { CAMPUS_PAGE_KEYS, CAMPUS_SERVICES } from "@/lib/campus";
import { toast } from "@/lib/toast";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { TopBar } from "@/components/ui/top-bar";
import { ArtIcon } from "@/components/ui/art-icon";
import { BoardEntry } from "@/features/freelance/board-entry";

const STEPS = ["บอกว่าฝากอะไร พร้อมตั้งค่าหิ้ว", "คนแรกที่กดรับได้งาน → จ่ายให้ระบบถือไว้", "ได้ของแล้วกดยืนยัน → ระบบโอนให้คนรับงาน"];

/** ฝากงานด่วนในมอทั้งหมด (เฉพาะงานในมอ — ฟรีแลนซ์และตลาดแยกหน้า) */
export function CampusScreen() {
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  return (
    <>
      <TopBar title="ฝากงานด่วนในมอ" subtitle="ตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน" backHref="/" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        <ol className="flex flex-col gap-1.5 rounded-[22px] bg-orange-50 p-3.5 text-sm text-ink-soft" aria-label="ฝากงานยังไง">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-orange-700">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
        <PickupPointPicker
          id="campus-deliver-to"
          label="ส่งที่ (จุดนัดรับของคุณ)"
          value={cart?.pickupPointId ?? "pp-lecture"}
          onChange={(id) => {
            void data.setCartPickup(id);
            const name = points?.find((p) => p.id === id)?.name;
            if (name) toast(`ส่งที่ “${name}” แล้ว`, "success");
          }}
        />
        <BoardEntry kind="campus" />
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6" aria-label="งานในมอ">
          {CAMPUS_PAGE_KEYS.flatMap((k) => CAMPUS_SERVICES.filter((s) => s.key === k)).map((s) => (
            <li key={s.key}>
              <Link
                href={s.href}
                className="group press flex h-full items-center gap-3 rounded-[22px] bg-white p-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
              >
                <span className="grid size-11 shrink-0 place-items-center">
                  <ArtIcon emoji={s.emoji} className="size-10" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold leading-tight text-ink">{s.short}</span>
                  <span className="block text-xs leading-snug text-ink-muted">{s.hint}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
