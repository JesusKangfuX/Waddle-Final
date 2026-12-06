"use client";

import { useState } from "react";
import Link from "next/link";
import { Clock3, MapPin } from "lucide-react";
import { data, useQuery, type ServiceRequest } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { categoryOf, timeLeft, urgencyOf } from "@/lib/requests";
import { TONE_SOFT_BG } from "@/lib/services";
import { MyGooseWalker } from "@/components/goose/my-goose";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ListSkeleton } from "@/components/ui/skeleton";
import { OfferFormSheet } from "@/features/request/offer-form";
import { cn } from "@/lib/utils";

/** บอร์ดประกาศขอยืมของ (ฝั่งมด): มีของให้ยืม → เสนอค่ายืม → เปิดแชทส่วนตัว */
export function RequestBoard() {
  const { data: board, loading } = useQuery("request-board", () => data.listRequestBoard());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const { data: me } = useQuery("me", () => data.getMe());
  const [target, setTarget] = useState<ServiceRequest | null>(null);

  if (loading && !board) return <ListSkeleton rows={3} />;
  if (!board?.length)
    return (
      <Card className="overflow-hidden p-4">
        <MyGooseWalker track="ant" label="ห่านนักหิ้วเดินรอประกาศขอยืม" />
        <p className="mt-1 text-center font-semibold">ยังไม่มีประกาศขอยืม</p>
        <p className="text-center text-sm text-ink-muted">มีคนขอยืมของเมื่อไร จะขึ้นที่นี่ให้เสนอค่ายืม</p>
      </Card>
    );

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">มีของให้ยืม? เสนอค่ายืมได้คนละ 1 ข้อเสนอ (แก้ราคาได้ในแชท) · ผู้ขอยืมเลือกข้อเสนอที่ถูกใจ · นัดรับ-คืนที่จุดนัดรับ</p>
      {board.map((r) => {
        const cat = categoryOf(r.category);
        const Icon = cat.icon;
        const u = users?.find((x) => x.id === r.requesterId);
        const myThread = threads?.find((t) => t.requestId === r.id && me && t.participantIds.includes(me.id));
        const urgent = r.urgency === "30m";
        return (
          <Card key={r.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-start gap-3">
              <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl text-ink-soft", TONE_SOFT_BG[cat.tone])}>
                <Icon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-snug">{r.title}</p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {cat.label} · {timeAgo(r.createdAt)}
                </p>
              </div>
              {r.budget ? (
                <span className="text-right">
                  <span className="block text-xs text-ink-muted">ให้ได้ถึง</span>
                  <span className="text-lg font-bold">{baht(r.budget)}</span>
                </span>
              ) : null}
            </div>
            {r.detail ? <p className="line-clamp-2 text-sm text-ink-soft">{r.detail}</p> : null}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-ink-soft">
                <MapPin className="size-3.5" aria-hidden />
                {r.place.label}
              </span>
              <Badge tone={urgent ? "red" : "neutral"} size="sm">
                <Clock3 aria-hidden />
                {urgencyOf(r.urgency).short} · {timeLeft(r.expiresAt)}
              </Badge>
              {u ? (
                <span className="ml-auto flex items-center gap-1.5 text-ink-muted">
                  <Avatar name={u.name} tone={u.tone} src={u.avatar} size="sm" className="scale-75" />
                  {u.name}
                </span>
              ) : null}
            </div>
            {myThread ? (
              <Button asChild variant="secondary" size="sm">
                <Link href={`/chat/${myThread.id}`}>เสนอแล้ว · ไปที่แชท</Link>
              </Button>
            ) : (
              <Button size="sm" onClick={() => setTarget(r)}>
                เสนอค่ายืม
              </Button>
            )}
          </Card>
        );
      })}
      {target ? <OfferFormSheet request={target} open onOpenChange={(v) => !v && setTarget(null)} /> : null}
    </div>
  );
}
