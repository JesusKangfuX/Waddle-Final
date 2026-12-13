/**
 * ส่วนแชท + แจ้งเตือน + รายงาน + การฟังข้อมูลเปลี่ยน (Realtime) ของ DataSource (โหมด supabase) — fork D2
 *
 * chatPart มี: listThreads, getThread, listMessages, sendMessage, markThreadRead, setThreadPinned,
 *   setNickname, sendVoiceMessage, openThread, listNotifications, markAllNotificationsRead, createReport
 * แยกส่งออก: subscribe(listener) (ให้ index.ts ใส่เป็น data.subscribe), notifyChanged()
 *
 * อ่าน: thread_view / messages / notifications ผ่าน RLS (เห็นเฉพาะห้องที่เป็นสมาชิก)
 * เขียน: rpc() → /api/rpc (rpc เรียก emitChange ของ bus ให้แล้ว)
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import type { DataSource } from "@/lib/data/source";
import type { AppNotification, ChatMessage, ChatThread } from "@/lib/data/types";
import { MAX_VOICE_SEC } from "@/lib/chat";
import { createClient } from "@/lib/supabase/client";
import { emitChange, onChange } from "@/lib/data/supabase/bus";
import { rpc } from "@/lib/data/supabase/rpc";
import { mapNotification, type Row } from "@/lib/data/supabase/mappers";
import { currentUserId, myBlockedIds } from "@/lib/data/supabase/session";
import { uploadDataUrl } from "@/lib/data/supabase/uploads";
import { mapMessage, mapThread, sortThreads, type MessageRow, type ThreadRow } from "@/lib/data/supabase/market-mappers";

const sb = () => createClient();

const THREAD_COLS = "id, task_id, listing_id, request_id, title, last_message, last_at, participant_ids, unread, activity_id, is_group, gig_id";

async function myPinnedThreadIds(uid: string): Promise<string[]> {
  const { data } = await sb().from("user_prefs").select("pinned_thread_ids").eq("user_id", uid).maybeSingle();
  const ids = (data as { pinned_thread_ids?: string[] | null } | null)?.pinned_thread_ids;
  return Array.isArray(ids) ? ids : [];
}

/** ใบอนุญาตชั่วคราวของไฟล์เสียงหลายไฟล์ในครั้งเดียว (bucket voice เป็นส่วนตัว) */
async function voiceUrls(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const todo = [...new Set(paths.filter((p) => p && !/^(https?:|data:)/.test(p)))];
  for (const p of paths) if (/^(https?:|data:)/.test(p)) out.set(p, p);
  if (!todo.length) return out;
  const { data, error } = await sb().storage.from("voice").createSignedUrls(todo, 3600);
  if (error || !data) return out;
  for (const r of data) if (r.path && r.signedUrl) out.set(r.path, r.signedUrl);
  return out;
}

export const chatPart: Pick<
  DataSource,
  | "listThreads"
  | "getThread"
  | "listMessages"
  | "sendMessage"
  | "markThreadRead"
  | "setThreadPinned"
  | "setNickname"
  | "sendVoiceMessage"
  | "sendPhotoMessage"
  | "openThread"
  | "listNotifications"
  | "markAllNotificationsRead"
  | "createReport"
> = {
  /* ---------------- ห้องแชท ---------------- */
  async listThreads(): Promise<ChatThread[]> {
    const uid = await currentUserId();
    if (!uid) return [];
    const [threads, pinned, blocked, senders] = await Promise.all([
      sb().from("thread_view").select(THREAD_COLS),
      myPinnedThreadIds(uid),
      myBlockedIds(uid),
      sb().from("thread_last_sender_view").select("thread_id, sender_id"),
    ]);
    if (threads.error) throw new Error("โหลดแชทไม่สำเร็จ ลองอีกครั้ง");
    // B-29: "รอคุณตอบ" = ข้อความล่าสุดจากคน (ไม่ใช่ระบบ) เป็นของอีกฝ่าย — เหมือน mock (ไม่หายแค่เพราะเปิดอ่าน)
    const last = new Map(((senders.data ?? []) as { thread_id: string; sender_id: string }[]).map((r) => [r.thread_id, r.sender_id]));
    const list = ((threads.data ?? []) as ThreadRow[])
      .map((r) => ({ ...mapThread(r, pinned), awaitingReply: Boolean(last.get(r.id) && last.get(r.id) !== uid) }))
      // ซ่อนห้องที่มีคนที่ฉันบล็อก (เหมือน mock)
      .filter((t) => !t.participantIds.some((p) => blocked.has(p)));
    return sortThreads(list);
  },

  async getThread(id): Promise<ChatThread | null> {
    const uid = await currentUserId();
    if (!uid) return null;
    const [row, pinned] = await Promise.all([sb().from("thread_view").select(THREAD_COLS).eq("id", id).maybeSingle(), myPinnedThreadIds(uid)]);
    return row.data ? mapThread(row.data as ThreadRow, pinned) : null;
  },

  async listMessages(threadId): Promise<ChatMessage[]> {
    const { data, error } = await sb()
      .from("messages")
      .select("id, thread_id, sender_id, text, at, offer_id, voice_path, voice_duration, quote_request_id, quote_id")
      .eq("thread_id", threadId)
      .order("at", { ascending: true })
      .order("id", { ascending: true });
    if (error) throw new Error("โหลดข้อความไม่สำเร็จ ลองอีกครั้ง");
    const rows = (data ?? []) as MessageRow[];
    const urls = await voiceUrls(rows.map((r) => r.voice_path ?? "").filter(Boolean));
    return rows.map((r) => mapMessage(r, r.voice_path ? urls.get(r.voice_path) : undefined));
  },

  async sendMessage(threadId, text) {
    const body = text.trim();
    if (!body) return;
    await rpc("send_message", { p_thread: threadId, p_text: body });
  },

  async markThreadRead(threadId) {
    // หน้าแชทเรียกเฉพาะตอนมีข้อความค้าง (thread.unread) — ไม่เช็กซ้ำเพื่อลดรอบไปกลับ
    await rpc("mark_thread_read", { p_thread: threadId });
  },

  async setThreadPinned(threadId, pinned) {
    await rpc("set_thread_pinned", { p_thread: threadId, p_pinned: pinned });
  },

  async setNickname(userId, nickname) {
    await rpc("set_nickname", { p_user: userId, p_nickname: nickname.trim().replace(/\s+/g, " ") });
  },

  async sendVoiceMessage(threadId, voice) {
    const sec = Math.max(1, Math.min(MAX_VOICE_SEC, Math.round(voice.durationSec)));
    let path: string | null = null;
    if (voice.src && voice.src.startsWith("data:")) {
      path = await uploadDataUrl("voice", `${threadId}/`, voice.src);
    }
    await rpc("send_voice_message", { p_thread: threadId, p_duration: sec, p_path: path });
  },

  async sendPhotoMessage() {
    throw new Error("ยังส่งรูปในแชทไม่ได้ในเวอร์ชันนี้");
  },

  async openThread({ listingId, lostFoundId, userId, title }) {
    return rpc<string>("open_thread", {
      p_user: userId,
      p_title: title,
      p_listing_id: listingId ?? null,
      p_lost_found_id: lostFoundId ?? null,
    });
  },

  /* ---------------- แจ้งเตือน ---------------- */
  async listNotifications(): Promise<AppNotification[]> {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data, error } = await sb().from("notifications").select("id, kind, title, body, at, read, href").eq("user_id", uid).order("at", { ascending: false }).limit(200);
    if (error) throw new Error("โหลดการแจ้งเตือนไม่สำเร็จ");
    return ((data ?? []) as Row[]).map(mapNotification);
  },

  async markAllNotificationsRead() {
    await rpc("mark_all_notifications_read");
  },

  /* ---------------- รายงาน ---------------- */
  async createReport(target, reason, detail) {
    await rpc("create_report", { p_target_type: target.type, p_target_id: target.id, p_reason: reason, p_detail: detail });
  },
};

/* ================================================================== */
/* data.subscribe — Realtime + bus ภายในแท็บ + สถานะล็อกอิน            */
/* ================================================================== */

/** ตารางที่อยู่ใน publication supabase_realtime (docs/BACKEND.md ข้อ 6) — RLS กรองว่าแต่ละคนได้แถวไหน */
// ฟรีแลนซ์ (migration 20261210001900): บอร์ดงาน ข้อเสนอ บริการ ใบเสนอราคา อัปเดตเองไม่ต้องรีเฟรช
const REALTIME_TABLES = [
  "messages",
  "chat_threads",
  "tasks",
  "notifications",
  "offers",
  "job_posts",
  "proposals",
  "gigs",
  "quotes",
  "quote_requests",
  "wallet_entries",
  "credit_entries",
  "payouts",
] as const;
const DEBOUNCE_MS = 150;
/** หน่วงการปิดช่อง Realtime เล็กน้อย กันเปิด/ปิดถี่ ๆ ตอนเปลี่ยนหน้า (และ StrictMode) */
const IDLE_CLOSE_MS = 1000;

let refCount = 0;
let channel: RealtimeChannel | null = null;
let authSub: { unsubscribe: () => void } | null = null;
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

/** รวบเหตุการณ์ที่มาเป็นชุด (เช่น งานเปลี่ยนสถานะ + ข้อความระบบ + แจ้งเตือน) ให้ดึงข้อมูลใหม่ครั้งเดียว */
let debounceLocal = false;
function emitDebounced(remote = false) {
  if (!remote) debounceLocal = true;
  if (debounceTimer) return;
  debounceTimer = setTimeout(
    () => {
      debounceTimer = null;
      const isRemote = !debounceLocal;
      debounceLocal = false;
      // B-29: แท็บที่ซ่อนอยู่ไม่ต้องโหลดใหม่ทุกเหตุการณ์ของคนทั้งมอ → เก็บไว้โหลดครั้งเดียวตอนกลับมาดู
      if (isRemote && typeof document !== "undefined" && document.hidden) {
        hiddenPending = true;
        return;
      }
      emitChange(isRemote);
    },
    remote ? REMOTE_DEBOUNCE_MS : DEBOUNCE_MS,
  );
}
let hiddenPending = false;
const REMOTE_DEBOUNCE_MS = 600;
function onVisible() {
  if (!document.hidden && hiddenPending) {
    hiddenPending = false;
    emitChange(true);
  }
}

/** ให้ส่วนอื่นแจ้งว่าข้อมูลเปลี่ยน (rpc() เรียก emitChange ของ bus อยู่แล้ว — ฟังก์ชันนี้เผื่อการเขียนที่ไม่ผ่าน rpc เช่นอัปโหลดไฟล์) */
export function notifyChanged(): void {
  emitDebounced();
}

function openChannel() {
  if (typeof window === "undefined" || channel) return;
  const client = sb();
  let ch = client.channel("waddle-data");
  for (const table of REALTIME_TABLES) {
    ch = ch.on("postgres_changes", { event: "*", schema: "public", table }, () => emitDebounced(true));
  }
  channel = ch.subscribe();
  document.addEventListener("visibilitychange", onVisible);
  authSub = client.auth.onAuthStateChange((event) => {
    // INITIAL_SESSION/TOKEN_REFRESHED ไม่ทำให้ข้อมูลที่เห็นเปลี่ยน · supabase-js ส่ง token ใหม่ให้ Realtime เอง
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") emitDebounced();
  }).data.subscription;
}

function closeChannel() {
  if (typeof document !== "undefined") document.removeEventListener("visibilitychange", onVisible);
  if (channel) {
    void sb().removeChannel(channel);
    channel = null;
  }
  authSub?.unsubscribe();
  authSub = null;
}

/**
 * ฟังว่าข้อมูลเปลี่ยน (DataSource.subscribe) — ใช้ช่อง Realtime เดียวร่วมกันทั้งแท็บ
 * เปิดช่องเมื่อมีผู้ฟังคนแรก ปิดเมื่อไม่มีผู้ฟังแล้ว
 */
export function subscribe(listener: () => void): () => void {
  const off = onChange(listener);
  refCount += 1;
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  if (refCount === 1) openChannel();
  let active = true;
  return () => {
    if (!active) return;
    active = false;
    off();
    refCount = Math.max(0, refCount - 1);
    if (refCount === 0 && !closeTimer) {
      closeTimer = setTimeout(() => {
        closeTimer = null;
        if (refCount === 0) closeChannel();
      }, IDLE_CLOSE_MS);
    }
  };
}
