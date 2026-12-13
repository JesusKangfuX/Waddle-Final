/**
 * DataSource ตัวจริง (Supabase) — ประกอบจากหลายส่วน แต่ละส่วน implement บางเมธอดของ DataSource
 * TypeScript ตรวจว่าครบทุกเมธอด (lib/data/source.ts)
 *
 * session.ts  ผู้ใช้ ล็อกอิน ยืนยันตัวตน ห่าน            (D1)
 * tasks.ts    งาน มด กระเป๋าเงิน ประกาศขอยืม แอดมิน     (D1)
 * chat.ts     แชท ข้อความเสียง แจ้งเตือน รายงาน subscribe (D2)
 * market.ts   จุดนัดรับ ร้าน เมนู ตะกร้า ตลาด ค้นหา        (D2)
 * social.ts   หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย (D2)
 * v2.ts       ส่วนที่ frontend เพิ่ม 7 ธ.ค. บนฐานจริง (เสนอค่าหิ้ว แก้/ลบงาน ล็อกอินอีเมล โปรด ผู้ช่วยร้าน …)
 * bridge.ts   ส่วนที่ยังใช้ mock ชั่วคราว: ฟรีแลนซ์ + การเงิน (งาน/ห้องแชทฟรีแลนซ์ส่งต่อให้ mock ตาม id)
 */
import type { DataSource, OutgoingOffer } from "@/lib/data/source";
import type { AppNotification, ChatThread, Task } from "@/lib/data/types";
import { taskEmoji } from "@/lib/campus";
import { currentUserId, sb } from "@/lib/data/supabase/session";
import { mapTask } from "@/lib/data/supabase/mappers";
import { sessionPart } from "@/lib/data/supabase/session";
import { adminPart, requestsPart, tasksPart } from "@/lib/data/supabase/tasks";
import { chatPart, subscribe as subscribeDb } from "@/lib/data/supabase/chat";
import { marketPart } from "@/lib/data/supabase/market";
import { socialPart } from "@/lib/data/supabase/social";
import { v2Part } from "@/lib/data/supabase/v2";
import { FREELANCE_DB, freelanceOutgoing, freelancePart } from "@/lib/data/supabase/freelance";
import { financePart } from "@/lib/data/supabase/finance";
import { rewardsPart } from "@/lib/data/supabase/rewards";
import { bridgePart, bridgedTask, bridgedTasks, bridgedThreads, isBridgedTaskId, isBridgedThreadId, subscribeMock, viaMock, viaMockRead } from "@/lib/data/supabase/bridge";

const real: DataSource = {
  ...sessionPart,
  ...tasksPart,
  ...requestsPart,
  ...adminPart,
  ...chatPart,
  ...marketPart,
  ...socialPart,
  ...v2Part,
  ...bridgePart,
  // ฟรีแลนซ์ที่ย้ายขึ้นฐานจริงแล้ว (NEXT_PUBLIC_FREELANCE_DB=1) ทับของ mock
  ...(FREELANCE_DB ? freelancePart : {}),
  // กระเป๋า Waddle + ถอนรายได้ ย้ายขึ้นฐานจริงพร้อมฟรีแลนซ์ (migration 20261210002100)
  ...(FREELANCE_DB ? financePart : {}),
  // เหรียญ + คูปอง (frontend2 · migration 20261210002600)
  ...rewardsPart,
  subscribe: subscribeDb,
};

const newestFirst = <T extends { createdAt?: string; lastAt?: string }>(a: T, b: T) => (b.lastAt ?? b.createdAt ?? "").localeCompare(a.lastAt ?? a.createdAt ?? "");

/** เมธอดที่รับ id งานเป็นตัวแรก: งานฟรีแลนซ์ (อยู่ใน mock) ส่งต่อให้ mock · นอกนั้นฐานจริง */
function byTask<K extends keyof DataSource>(name: K): DataSource[K] {
  return (async (...args: unknown[]) => {
    if (await isBridgedTaskId(args[0] as string)) return (viaMock as (n: K, ...a: unknown[]) => unknown)(name, ...args);
    return (real[name] as unknown as (...a: unknown[]) => unknown)(...args);
  }) as unknown as DataSource[K];
}

/** เมธอดที่รับ id ห้องแชทเป็นตัวแรก: ห้องฟรีแลนซ์ส่งต่อให้ mock */
function byThread<K extends keyof DataSource>(name: K, readOnly = false): DataSource[K] {
  return (async (...args: unknown[]) => {
    if (await isBridgedThreadId(args[0] as string)) return ((readOnly ? viaMockRead : viaMock) as (n: K, ...a: unknown[]) => unknown)(name, ...args);
    return (real[name] as unknown as (...a: unknown[]) => unknown)(...args);
  }) as unknown as DataSource[K];
}

/** ข้อเสนอค่าหิ้วที่ฉันส่งไปและยังรอคนฝากตอบ (งานยังเปิดอยู่) */
async function myCampusBids(): Promise<OutgoingOffer[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const { data: bids } = await sb().from("task_bids").select("id, task_id, fee, at").eq("ant_id", uid).eq("status", "active");
  const rows = (bids ?? []) as { id: string; task_id: string; fee: number; at: string }[];
  if (rows.length === 0) return [];
  const { data: tasks } = await sb()
    .from("task_view")
    .select("*")
    .in(
      "id",
      rows.map((b) => b.task_id),
    )
    .eq("status", "open")
    .is("ant_id", null);
  const byId = new Map(((tasks ?? []) as Record<string, unknown>[]).map((r) => [String(r.id), mapTask(r)]));
  return rows.flatMap((b) => {
    const t = byId.get(b.task_id);
    return t
      ? [
          {
            kind: "bid" as const,
            id: b.id,
            title: t.title,
            price: b.fee,
            days: 0,
            at: new Date(b.at).toISOString(),
            href: `/ant/jobs/${t.id}`,
            jobId: t.id,
            customerId: t.requesterId,
            emoji: taskEmoji(t),
          },
        ]
      : [];
  });
}

export const data: DataSource = {
  ...real,

  // งานของฉัน/งานที่ฉันรับ = ฐานจริง + งานฟรีแลนซ์จาก mock
  async listMyTasks() {
    const [db, fl] = await Promise.all([real.listMyTasks(), bridgedTasks("mine")]);
    return [...db, ...fl].sort(newestFirst);
  },
  async listMyJobs() {
    const [db, fl] = await Promise.all([real.listMyJobs(), bridgedTasks("jobs")]);
    return [...db, ...fl].sort(newestFirst);
  },
  async getTask(id) {
    return (await real.getTask(id)) ?? (await bridgedTask(id));
  },
  payTask: byTask("payTask"),
  cancelTask: byTask("cancelTask"),
  releaseTask: byTask("releaseTask"),
  deleteTask: byTask("deleteTask"),
  openDispute: byTask("openDispute"),
  submitReview: byTask("submitReview"),
  simulateNext: byTask("simulateNext"),
  demoAutoRelease: byTask("demoAutoRelease"),
  resolveDispute: byTask("resolveDispute"),

  // แชท = ฐานจริง + ห้องฟรีแลนซ์จาก mock
  async listThreads() {
    const [db, fl] = await Promise.all([real.listThreads(), bridgedThreads()]);
    return [...db, ...fl].sort(newestFirst) as ChatThread[];
  },
  getThread: byThread("getThread", true),
  listMessages: byThread("listMessages", true),
  sendMessage: byThread("sendMessage"),
  sendVoiceMessage: byThread("sendVoiceMessage"),
  markThreadRead: byThread("markThreadRead"),
  setThreadPinned: byThread("setThreadPinned"),

  // แจ้งเตือน = ฐานจริง + ส่วนฟรีแลนซ์/การเงินใน mock (เฉพาะที่ลิงก์ไปหน้าฟรีแลนซ์/การเงิน หรืองานฟรีแลนซ์)
  // แชทไม่อยู่ในแจ้งเตือน (มีแท็บแชทของตัวเอง — เหมือน mock)
  async listNotifications() {
    // เปิด NEXT_PUBLIC_FREELANCE_DB: ฟรีแลนซ์และการเงินอยู่บนฐานจริงทั้งหมดแล้ว → ไม่ต้องรวมแจ้งเตือนจาก mock
    if (FREELANCE_DB) return (await real.listNotifications()).filter((n) => n.kind !== "chat").sort((a, b) => b.at.localeCompare(a.at));
    const [db, fl, tasks] = await Promise.all([
      real.listNotifications(),
      (viaMockRead("listNotifications") as Promise<AppNotification[]>).catch(() => [] as AppNotification[]),
      Promise.all([bridgedTasks("mine"), bridgedTasks("jobs")]).then(([a, b]) => new Set([...a, ...b].map((t: Task) => t.id))),
    ]);
    const fromMock = /^\/(freelance|finance|gigs?)(\/|\?|$)/;
    const mine = fl.filter((n) => fromMock.test(n.href ?? "") || [...tasks].some((id) => (n.href ?? "").includes(id)));
    return [...db, ...mine].filter((n) => n.kind !== "chat").sort((a, b) => b.at.localeCompare(a.at));
  },

  // ข้อเสนอที่ฉันส่ง = ใบเสนอราคา/ข้อเสนอฟรีแลนซ์ (mock หรือฐานจริงเมื่อเปิด NEXT_PUBLIC_FREELANCE_DB) + ข้อเสนอค่าหิ้วงานในมอ (ฐานจริง)
  async listMyOutgoing() {
    const [fl, bids] = await Promise.all([
      FREELANCE_DB ? freelanceOutgoing() : (viaMockRead("listMyOutgoing") as Promise<OutgoingOffer[]>).then((l) => l.filter((o) => o.kind !== "bid")).catch(() => [] as OutgoingOffer[]),
      myCampusBids(),
    ]);
    return [...fl, ...bids].sort((a, b) => b.at.localeCompare(a.at));
  },

  // รีเซ็ตเดโม: ฐานจริงทั้งก้อน + ส่วนฟรีแลนซ์/การเงินใน mock ของเบราว์เซอร์นี้
  // ต้องส่งรหัสรีเซ็ตต่อด้วย — เดิมส่งแค่ mode รหัสจึงไปถึงเซิร์ฟเวอร์เป็นค่าว่าง ขึ้น "รหัสรีเซ็ตไม่ถูกต้อง" ทุกครั้ง (D-136c)
  async resetDemo(mode, resetKey) {
    await real.resetDemo(mode, resetKey);
    await (viaMock("resetDemo") as Promise<void>).catch(() => undefined);
  },

  // หน้าจอดึงใหม่เมื่อฐานจริงหรือ mock เปลี่ยน
  subscribe(listener) {
    const offDb = subscribeDb(listener);
    const offMock = subscribeMock(listener);
    return () => {
      offDb();
      offMock();
    };
  },
};
