"use client";

import { data, useQuery } from "@/lib/data";
import { stageFor, STAGES, TRACK_META, type GooseTrack } from "@/components/goose/evolution";
import { Goose, type GooseState } from "@/components/goose/goose";
import { GooseWalker } from "@/components/goose/goose-walker";

/** ข้อมูลห่านประจำตัวของฉัน (ตามจำนวนงาน) */
export function useMyGoose(track: GooseTrack) {
  const { data: me } = useQuery("me", () => data.getMe());
  const count = me ? (track === "user" ? me.requestsDone : me.antJobsDone) : 0;
  const info = stageFor(track, count);
  return { ready: Boolean(me), count, ...info, meta: TRACK_META[track], stages: STAGES[track] };
}

/** ห่านประจำตัว (แต่งตัวตามระดับ) */
export function MyGoose({
  track,
  state = "idle",
  size = 96,
  className,
  decorative = true,
  allowMany,
}: {
  track: GooseTrack;
  state?: GooseState;
  size?: number;
  className?: string;
  decorative?: boolean;
  allowMany?: boolean;
}) {
  const g = useMyGoose(track);
  if (!g.ready) return <span aria-hidden className={className} style={{ width: size, height: size, display: "inline-block" }} />;
  return (
    <Goose
      state={state}
      look={g.stage.look}
      size={size}
      className={className}
      decorative={decorative}
      allowMany={allowMany}
      label={`${g.meta.title} ระดับ ${g.stage.level} ${g.stage.name}`}
    />
  );
}

/** ห่านประจำตัวเดินไปมา (ใช้ตอนรอ) */
export function MyGooseWalker({ track, label, className }: { track: GooseTrack; label?: string; className?: string }) {
  const g = useMyGoose(track);
  return <GooseWalker look={g.ready ? g.stage.look : {}} label={label} className={className} />;
}
