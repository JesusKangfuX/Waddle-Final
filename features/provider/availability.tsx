"use client";

import { data, useQuery, type Gig } from "@/lib/data";

/**
 * บริการฟรีแลนซ์ของฉัน (ทั้งที่เปิดและพัก) — ใช้บนหน้าแรกโหมดรับงาน
 * สวิตช์ "พร้อมรับงานในมอ" (AvailabilitySettings) ไม่เคยถูกใช้ และรับงานไม่ได้เช็กสถานะนี้ → เอาออก (B-43 · D-131)
 */
export function useAvailability() {
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: gigs } = useQuery(me ? `gigs:owner:${me.id}:all` : null, () => data.listGigs({ ownerId: me?.id, includePaused: true }));
  const total = gigs?.length ?? 0;
  const live = (gigs ?? []).filter((g) => g.status !== "paused").length;
  return { ready: Boolean(session && gigs), gigs: gigs ?? ([] as Gig[]), total, live };
}
