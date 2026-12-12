"use client";

import { nextOpenLabel, parseHours } from "@/lib/store-hours";
import Link from "next/link";
import { Clock, MapPin, Users } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { keepThai } from "@/lib/thai";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { FlowPage } from "@/components/ui/flow-page";
import { ListSkeleton } from "@/components/ui/skeleton";
import { Thumb } from "@/components/ui/thumb-art";

export function RoundsScreen() {
  const { data: rounds, loading } = useQuery("rounds", () => data.listRounds());
  const { data: stores } = useQuery("stores:all", () => data.listStores("all"));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());

  // ทุกร้านในมอปิดอยู่ → ไม่ใช่ "คนรับงานจะรับเร็ว ๆ นี้" แต่บอกว่าร้านเปิดอีกครั้งเมื่อไร
  const canteens = (stores ?? []).filter((s) => !s.ownerId);
  const allClosed = canteens.length > 0 && canteens.every((s) => !s.isOpen);
  const earliestOpen = canteens
    .map((s) => ({ label: nextOpenLabel(s.openHours), open: parseHours(s.openHours)?.open ?? 9999 }))
    .filter((x): x is { label: string; open: number } => Boolean(x.label))
    .sort((a, b) => Number(a.label.includes("พรุ่งนี้")) - Number(b.label.includes("พรุ่งนี้")) || a.open - b.open)[0]?.label;

  return (
    <FlowPage
      title="สั่งรวมรอบ"
      subtitle={<ExampleTag label="รอบตัวอย่าง" className="mt-0.5" />}
      intro={
        <>
          <span className="block font-bold text-ink">ฝากไปกับคนรับงานที่กำลังไปร้านอยู่แล้ว</span>
          หารค่าหิ้วกัน ของมาถึงจุดนัดรับพร้อมรอบ
        </>
      }
      goose="delivering"
      backHref="/food"
    >
      {loading && !rounds ? (
        <ListSkeleton rows={2} />
      ) : rounds && rounds.length > 0 ? (
        rounds.map((r) => {
          const store = stores?.find((s) => s.id === r.storeId);
          const ant = users?.find((u) => u.id === r.antId);
          const point = points?.find((p) => p.id === r.pickupPointId);
          return (
            <Card key={r.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-center gap-3">
                {store ? <Thumb art={store.category} photo={store.photo} tone={store.tone} size="md" /> : null}
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{keepThai(store?.name ?? "")}</p>
                  <p className="flex items-center gap-1 text-sm text-ink-muted">
                    <Clock className="size-4" aria-hidden /> ออก {clock(r.departAt)}
                  </p>
                </div>
                <Badge tone={r.slotsLeft <= 1 ? "red" : "grass"}>
                  <Users /> เหลือ {r.slotsLeft} ที่
                </Badge>
              </div>
              <div className="flex items-center gap-2 rounded-lg bg-cream-deep p-3 text-sm">
                {ant ? <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} size="sm" verified={ant.verified} /> : null}
                <span className="flex-1 text-ink-soft">
                  <span className="font-semibold text-ink">{ant?.name}</span> เป็นคนรับงานรอบนี้
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5" aria-hidden /> ส่งที่ {point?.name}
                  </span>
                </span>
                <span className="text-right">
                  <span className="block text-xs text-ink-muted">ค่าหิ้ว</span>
                  <span className="font-display text-lg font-bold">{baht(r.feeShare)}</span>
                </span>
              </div>
              <Button asChild className="w-full">
                <Link href={`/food/${r.storeId}?round=${r.id}`}>ฝากไปกับรอบนี้</Link>
              </Button>
            </Card>
          );
        })
      ) : (
        <EmptyState
          goose="empty"
          title="ยังไม่มีรอบที่เปิดอยู่"
          description={allClosed ? (earliestOpen ? `ตอนนี้ร้านในมอปิดหมดแล้ว · ${earliestOpen}` : "ตอนนี้ร้านในมอปิดหมดแล้ว") : "สั่งแบบปกติได้เลย คนรับงานจะรับงานเร็ว ๆ นี้"}
        />
      )}
    </FlowPage>
  );
}
