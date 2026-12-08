"use client";

import { useState } from "react";
import { Lock, Sparkles } from "lucide-react";
import { data, useMutation } from "@/lib/data";
import { STAGES, TRACK_META, type GooseTrack } from "@/components/goose/evolution";
import { Goose } from "@/components/goose/goose";
import { useMyGoose } from "@/components/goose/my-goose";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

/** G1 ห่านของฉัน — ห่าน 2 สาย (คนฝาก/ผู้หิ้ว) กลายร่างตามจำนวนงาน */
export function GooseScreen() {
  const [track, setTrack] = useState<GooseTrack>("user");
  return (
    <>
      <TopBar title="ห่านของฉัน" subtitle="ยิ่งใช้งานมาก ห่านยิ่งกลายร่าง" backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-10 pt-1">
        <Tabs value={track} onValueChange={(v) => setTrack(v as GooseTrack)}>
          <TabsList>
            <TabsTrigger value="user">ห่านนักฝาก</TabsTrigger>
            <TabsTrigger value="ant">ห่านนักหิ้ว</TabsTrigger>
          </TabsList>
        </Tabs>
        <TrackView key={track} track={track} />
      </div>
    </>
  );
}

function TrackView({ track }: { track: GooseTrack }) {
  const g = useMyGoose(track);
  const bump = useMutation(data.bumpGoose);
  const meta = TRACK_META[track];
  return (
    <>
      <Card className="flex flex-col items-center gap-1 overflow-hidden px-4 pb-5 pt-6 text-center">
        <div className="relative">
          <span aria-hidden className="absolute inset-x-6 bottom-3 top-10 rounded-full bg-orange-50" />
          <Goose
            state={g.stage.level === 5 ? "activity" : "idle"}
            look={g.stage.look}
            size={210}
            className="relative"
            label={`${meta.title} ระดับ ${g.stage.level} ${g.stage.name}`}
            allowMany
          />
        </div>
        <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
          {meta.title} · Lv.{g.stage.level}
        </p>
        <h2 className="text-2xl font-bold">{g.stage.name}</h2>
        <p className="text-sm text-ink-muted">{g.stage.blurb}</p>

        <div className="mt-4 w-full">
          <div className="flex justify-between text-xs text-ink-muted">
            <span>
              {meta.unit} {g.count} งาน
            </span>
            <span>{g.next ? `ร่างถัดไปที่ ${g.next.min} งาน` : "ร่างสุดท้ายแล้ว"}</span>
          </div>
          <div
            className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-cream-deep"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(g.progress * 100)}
            aria-label="ความคืบหน้าสู่ร่างถัดไป"
          >
            <div className="h-full rounded-full bg-orange-500 transition-[width] duration-700" style={{ width: `${Math.max(4, g.progress * 100)}%` }} />
          </div>
          {g.next ? (
            <p className="mt-2 text-sm">
              อีก <b>{g.remaining}</b> งาน จะกลายร่างเป็น <b>{g.next.name}</b>
            </p>
          ) : null}
        </div>
      </Card>

      <section className="flex flex-col gap-2" aria-labelledby="stages-title">
        <h2 id="stages-title" className="text-base font-semibold">
          เส้นทางกลายร่าง
        </h2>
        <ol className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
          {STAGES[track].map((s) => {
            const unlocked = g.count >= s.min;
            const current = s.level === g.stage.level;
            return (
              <li
                key={s.level}
                className={cn(
                  "flex w-[112px] shrink-0 flex-col items-center gap-1 rounded-2xl border bg-white p-2 text-center",
                  current ? "border-orange-500" : "border-line",
                )}
              >
                <div className="relative">
                  <Goose
                    state="idle"
                    look={s.look}
                    size={88}
                    decorative
                    allowMany
                    className={unlocked ? undefined : "opacity-15 [filter:brightness(0)]"}
                  />
                  {!unlocked ? (
                    <span className="absolute inset-0 grid place-items-center">
                      <Lock className="size-5 text-ink-muted" aria-hidden />
                    </span>
                  ) : null}
                </div>
                <p className="text-[11px] font-semibold text-orange-700">Lv.{s.level}</p>
                <p className="text-xs font-semibold leading-tight">{unlocked ? s.name : "???"}</p>
                <p className="text-[11px] text-ink-muted">{s.min} งาน</p>
              </li>
            );
          })}
        </ol>
      </section>

      <Card tone="cream" className="flex flex-col gap-1 p-4 text-sm text-ink-soft">
        <p className="font-semibold text-ink">ห่านโตยังไง</p>
        {track === "user" ? (
          <p>ทุกครั้งที่ฝากงานสำเร็จ (กด &ldquo;ได้รับของแล้ว&rdquo;) ได้ +1 งาน</p>
        ) : (
          <p>ทุกครั้งที่หิ้วงานสำเร็จ (คนฝากกด &ldquo;ได้รับของแล้ว&rdquo;) ได้ +1 งาน</p>
        )}
        <p>ห่านของคุณจะโชว์ในโปรไฟล์ และในการ์ดข้อเสนอราคาเวลาเป็นคนรับงาน</p>
      </Card>

      <Button variant="secondary" onClick={() => bump.mutate(track, 1)} loading={bump.pending}>
        <Sparkles aria-hidden />
        DEMO: +1 งานสำเร็จ (ลองดูห่านกลายร่าง)
      </Button>
    </>
  );
}
