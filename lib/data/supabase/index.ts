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
import type { DataSource } from "@/lib/data/source";
import type { AppNotification, ChatThread, Task } from "@/lib/data/types";
import { sessionPart } from "@/lib/data/supabase/session";
import { adminPart, requestsPart, tasksPart } from "@/lib/data/supabase/tasks";
import { chatPart, subscribe as subscribeDb } from "@/lib/data/supabase/chat";
import { marketPart } from "@/lib/data/supabase/market";
import { socialPart } from "@/lib/data/supabase/social";
import { v2Part } from "@/lib/data/supabase/v2";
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
  subscribe: subscribeDb,
};

const newestFirst = <T extends { createdAt?: string; lastAt?: string }>(a: T, b: T) =>
  (b.lastAt ?? b.createdAt ?? "").localeCompare(a.lastAt ?? a.createdAt ?? "");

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

  // แจ้งเตือนจากส่วนฟรีแลนซ์/การเงินใน mock (เฉพาะที่ลิงก์ไปหน้าฟรีแลนซ์หรืองานฟรีแลนซ์)
  async listNotifications() {
    const [db, fl, tasks] = await Promise.all([
      real.listNotifications(),
      (viaMockRead("listNotifications") as Promise<AppNotification[]>).catch(() => [] as AppNotification[]),
      Promise.all([bridgedTasks("mine"), bridgedTasks("jobs")]).then(([a, b]) => new Set([...a, ...b].map((t: Task) => t.id))),
    ]);
    const mine = fl.filter((n) => /\/(freelance|gigs?|jobs?|finance)\b/.test(n.href ?? "") || [...tasks].some((id) => (n.href ?? "").includes(id)));
    return [...db, ...mine].sort((a, b) => b.at.localeCompare(a.at));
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
