"use client";

import { Goose } from "@/components/goose/goose";
import { STAGES } from "@/components/goose/evolution";
import { GOOSE_LABELS, GOOSE_OUTFITS, GOOSE_STATES } from "@/components/goose/states";
import { GooseWalker } from "@/components/goose/goose-walker";
import { Card } from "@/components/ui/card";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { Switch } from "@/components/ui/switch";
import { TopBar } from "@/components/ui/top-bar";
import { setPrefs, usePrefs } from "@/lib/prefs";

/** แกลเลอรีห่าน — ข้อยกเว้นกฎห่านตัวเดียว (allowMany) */
export function GooseGallery() {
  const { reduceMotion } = usePrefs();
  return (
    <MobileFrame>
      <TopBar title="ห่านน้อย" subtitle="ท่าทาง · ชุด · ร่างวิวัฒนาการ" backHref="/dev/design-system" />
      <main className="flex flex-col gap-6 px-4 pb-10">
        <label className="flex items-center justify-between rounded-2xl border border-line bg-white px-4 py-3 font-medium">
          ลดการเคลื่อนไหว
          <Switch checked={reduceMotion} onCheckedChange={(v) => setPrefs({ reduceMotion: v })} />
        </label>

        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">เดินรอ (มุมข้าง)</h2>
          <Card className="p-2" data-goose-card="walker">
            <GooseWalker />
          </Card>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">ท่าทาง</h2>
          <div className="grid grid-cols-2 gap-3">
            {GOOSE_STATES.map((s) => (
              <Card key={s} className="flex flex-col items-center gap-1 p-3" data-goose-card={s}>
                <Goose state={s} size={140} allowMany />
                <p className="text-sm font-semibold">{s}</p>
                <p className="text-center text-xs text-ink-muted">{GOOSE_LABELS[s]}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-semibold">ชุด</h2>
          <div className="grid grid-cols-3 gap-3">
            {GOOSE_OUTFITS.map((o) => (
              <Card key={o} className="flex flex-col items-center gap-1 p-2" data-goose-card={`outfit-${o}`}>
                <Goose state="idle" outfit={o} size={100} allowMany />
                <p className="text-xs font-semibold">{o}</p>
              </Card>
            ))}
          </div>
        </section>

        {(["user", "ant"] as const).map((track) => (
          <section key={track} className="flex flex-col gap-2">
            <h2 className="font-semibold">{track === "user" ? "สายผู้ฝาก" : "สายผู้หิ้ว"}</h2>
            <div className="grid grid-cols-3 gap-3">
              {STAGES[track].map((s) => (
                <Card key={s.level} className="flex flex-col items-center gap-1 p-2" data-goose-card={`${track}-${s.level}`}>
                  <Goose state="idle" look={s.look} size={100} allowMany />
                  <p className="text-center text-xs font-semibold">
                    Lv.{s.level} {s.name}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </main>
    </MobileFrame>
  );
}
