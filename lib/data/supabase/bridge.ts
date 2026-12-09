/**
 * สะพานชั่วคราว (เฟส 1 ของการรวม frontend 7 ธ.ค.) — ส่วนใหม่ที่ฐานจริงยังไม่มีตาราง ให้ทำงานบน mock ในเบราว์เซอร์ไปก่อน
 *   ฟรีแลนซ์: บริการ โพสต์หาฟรีแลนซ์ ข้อเสนอ ใบเสนอราคา ส่งงาน/ขอแก้ (+ งาน/ห้องแชทที่เกิดจากส่วนนี้)
 *   การเงิน: กระเป๋า Waddle เติมเงิน ถอนเงิน ประวัติถอน
 * ส่วนอื่นทั้งหมดอยู่บน Supabase จริง · ย้ายส่วนไหนขึ้นฐานจริงแล้วให้ลบออกจากไฟล์นี้
 *
 * กติกา
 * - mock เก็บข้อมูลแยกตามอีเมล (D-050) → ก่อนเรียกทุกครั้งตั้งบัญชี mock ให้ตรงกับผู้ใช้ที่ล็อกอิน Supabase อยู่
 * - mock ใช้ "u-me" แทนผู้ใช้ปัจจุบัน และ u-ton… แทนผู้ใช้ตัวอย่าง → แปลงเป็น uuid ของฐานจริง (seed-ids.ts) ทั้งขาออกและขาเข้า
 * - งาน/ห้องแชทของ mock ที่ไม่ใช่ส่วนฟรีแลนซ์ (ข้อมูลตัวอย่างซ้ำกับฐานจริง) ไม่ถูกนำมาแสดง
 */
import { data as mock, mirrorAccountStatus } from "@/lib/data/mock";
import type { DataSource } from "@/lib/data/source";
import type { ChatThread, Task } from "@/lib/data/types";
import { USER_UUID } from "@/lib/data/supabase/seed-ids";
import { currentUserId, sb } from "@/lib/data/supabase/session";
import { emitChange } from "@/lib/data/supabase/bus";
import { FREELANCE_DB } from "@/lib/data/supabase/freelance-flag";

const FAH_EMAIL = "fah.example@mail.kmutt.ac.th";
const KMUTT = /@mail\.kmutt\.ac\.th$/i;

/* ---------------- แปลง id ---------------- */

let meUuid: string | null = null;
const toDbMap = (): Record<string, string> => ({ ...USER_UUID, ...(meUuid ? { "u-me": meUuid } : {}) });
const toMockMap = (): Record<string, string> => {
  const m: Record<string, string> = {};
  for (const [k, v] of Object.entries(USER_UUID)) if (k !== "u-me") m[v] = k;
  if (meUuid) m[meUuid] = "u-me";
  return m;
};

function translate<T>(value: T, map: Record<string, string>): T {
  if (typeof value === "string") return (map[value] ?? value) as T;
  if (Array.isArray(value)) return value.map((v) => translate(v, map)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = translate(v, map);
    return out as T;
  }
  return value;
}

/* ---------------- ตั้งบัญชี mock ให้ตรงกับผู้ใช้ Supabase ---------------- */

let syncedFor: string | null = null;
let syncing: Promise<void> | null = null;

async function syncMockAccount(): Promise<void> {
  const uid = await currentUserId();
  if (!uid) throw new Error("เข้าสู่ระบบก่อน");
  meUuid = uid;
  if (syncedFor === uid) return;
  if (syncing) return syncing;
  syncing = (async () => {
    const { data } = await sb().auth.getUser();
    const email = (data.user?.email ?? "").toLowerCase();
    if (email === FAH_EMAIL || uid === USER_UUID["u-me"]) await mock.demoSignInAs("kmutt");
    else if (KMUTT.test(email)) {
      const code = await mock.requestLoginCode(email);
      await mock.confirmLoginCode(email, code);
    } else await mock.demoSignInAs("external", "google");
    // สถานะบัตรจริงจากฐาน → บัญชี mock (ไม่งั้นคนที่ยืนยันแล้วจ้าง/เปิดบริการฟรีแลนซ์ไม่ได้)
    const { data: acc } = await sb().from("accounts").select("student_card, id_card").eq("user_id", uid).maybeSingle();
    if (acc) mirrorAccountStatus({ studentCard: acc.student_card ?? undefined, idCard: acc.id_card ?? undefined });
    syncedFor = uid;
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

/** ผู้ใช้เปลี่ยน (ออกจากระบบ/สลับบัญชี) → ครั้งหน้าตั้งบัญชี mock ใหม่ */
export function resetBridge() {
  syncedFor = null;
  meUuid = null;
}

type Fn = (...args: never[]) => Promise<unknown>;

/** เรียกเมธอดของ mock: ตั้งบัญชีให้ตรง → แปลง id ขาเข้า → เรียก → แปลง id ขาออก → แจ้งหน้าจอให้ดึงใหม่ถ้าเป็นการเขียน */
async function call<K extends keyof DataSource>(name: K, args: unknown[], write: boolean): Promise<unknown> {
  await syncMockAccount();
  const fn = mock[name] as unknown as (...a: unknown[]) => Promise<unknown>;
  const result = await fn(...translate(args, toMockMap()));
  if (write) emitChange();
  return translate(result, toDbMap());
}

const read = <K extends keyof DataSource>(name: K) =>
  ((...args: unknown[]) => call(name, args, false)) as unknown as DataSource[K];
const write = <K extends keyof DataSource>(name: K) =>
  ((...args: unknown[]) => call(name, args, true)) as unknown as DataSource[K];

/* ---------------- งาน/ห้องแชทที่เป็นของ mock (ส่วนฟรีแลนซ์) ---------------- */

const isBridgedTask = (t: Task | null | undefined): t is Task => Boolean(t && t.kind === "freelance");

/** งานฟรีแลนซ์ทั้งหมดของฉันใน mock (แปลง id แล้ว) */
export async function bridgedTasks(which: "mine" | "jobs"): Promise<Task[]> {
  // ฟรีแลนซ์บนฐานจริง: งานฟรีแลนซ์ทั้งหมดอยู่ในฐาน ไม่ปนกับงานตัวอย่างใน mock
  if (FREELANCE_DB) return [];
  try {
    const list = (await call(which === "mine" ? "listMyTasks" : "listMyJobs", [], false)) as Task[];
    return list.filter(isBridgedTask);
  } catch {
    return [];
  }
}

/** งานใน mock ตาม id — คืนเฉพาะงานฟรีแลนซ์ */
export async function bridgedTask(id: string): Promise<Task | null> {
  if (FREELANCE_DB) return null;
  try {
    const t = (await call("getTask", [id], false)) as Task | null;
    return isBridgedTask(t) ? t : null;
  } catch {
    return null;
  }
}

/** ห้องแชทฟรีแลนซ์ใน mock: ห้องสอบถามบริการ (gigId) หรือห้องของงานฟรีแลนซ์ */
export async function bridgedThreads(): Promise<ChatThread[]> {
  if (FREELANCE_DB) return [];
  try {
    const [list, mine, jobs] = await Promise.all([
      call("listThreads", [], false) as Promise<ChatThread[]>,
      bridgedTasks("mine"),
      bridgedTasks("jobs"),
    ]);
    const taskIds = new Set([...mine, ...jobs].map((t) => t.id));
    return list.filter((th) => Boolean(th.gigId) || Boolean(th.taskId && taskIds.has(th.taskId)));
  } catch {
    return [];
  }
}

/** ห้องแชทนี้อยู่ใน mock ไหม (ห้องฟรีแลนซ์) */
export async function isBridgedThreadId(threadId: string): Promise<boolean> {
  return (await bridgedThreads()).some((th) => th.id === threadId);
}

/** งานนี้อยู่ใน mock ไหม (งานฟรีแลนซ์) */
export async function isBridgedTaskId(taskId: string): Promise<boolean> {
  return Boolean(await bridgedTask(taskId));
}

/** เรียกเมธอดเดียวกันของ mock ตรง ๆ (ใช้ตอนงาน/ห้องเป็นของ mock) */
export const viaMock = <K extends keyof DataSource>(name: K, ...args: Parameters<DataSource[K]>) =>
  call(name, args, true) as ReturnType<DataSource[K]>;
export const viaMockRead = <K extends keyof DataSource>(name: K, ...args: Parameters<DataSource[K]>) =>
  call(name, args, false) as ReturnType<DataSource[K]>;

/** ข้อมูล mock เปลี่ยน (เช่น ตัวจับเวลาโอนอัตโนมัติ) → หน้าจอดึงใหม่ */
export function subscribeMock(listener: () => void): () => void {
  return mock.subscribe(listener);
}

/* ---------------- เมธอดที่ยังใช้ mock ทั้งก้อน ---------------- */

export const bridgePart = {
  // ฟรีแลนซ์
  listGigs: read("listGigs"),
  getGig: read("getGig"),
  openGigThread: write("openGigThread"),
  requestQuote: write("requestQuote"),
  listQuoteRequests: read("listQuoteRequests"),
  listQuotes: read("listQuotes"),
  listMyOutgoing: read("listMyOutgoing"),
  withdrawProposal: write("withdrawProposal"),
  sendQuote: write("sendQuote"),
  demoSellerQuote: write("demoSellerQuote"),
  acceptQuote: write("acceptQuote"),
  declineQuote: write("declineQuote"),
  deliverWork: write("deliverWork"),
  requestRevision: write("requestRevision"),
  createGig: write("createGig"),
  updateGig: write("updateGig"),
  setGigStatus: write("setGigStatus"),
  demoCustomerInquiry: write("demoCustomerInquiry"),
  demoBuyerAcceptQuote: write("demoBuyerAcceptQuote"),
  createJobPost: write("createJobPost"),
  listMyJobPosts: read("listMyJobPosts"),
  getJobPost: read("getJobPost"),
  listProposals: read("listProposals"),
  acceptProposal: write("acceptProposal"),
  closeJobPost: write("closeJobPost"),
  updateJobPost: write("updateJobPost"),
  deleteJobPost: write("deleteJobPost"),
  listJobBoard: read("listJobBoard"),
  sendProposal: write("sendProposal"),
  demoClientAcceptProposal: write("demoClientAcceptProposal"),
  // การเงิน
  getCredit: read("getCredit"),
  listCreditLog: read("listCreditLog"),
  topUp: write("topUp"),
  listPayouts: read("listPayouts"),
  withdraw: write("withdraw"),
} satisfies Partial<Record<keyof DataSource, Fn>>;
