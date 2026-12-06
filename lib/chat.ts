import type { ChatMessage, ChatThread, Task, UserSummary } from "@/lib/data/types";
import { contactRevealed } from "@/lib/status";

/** ปักหมุดแชทได้สูงสุดกี่ห้อง */
export const MAX_PINNED = 5;
/** ข้อความเสียงยาวสุด (วินาที) — เก็บใน localStorage ของเดโม จึงจำกัดไว้ */
export const MAX_VOICE_SEC = 60;
/** ข้อความติดกันจากคนเดียวกันภายในกี่นาทีถึงรวบเป็นกลุ่มเดียว (แบบ IG) */
export const GROUP_GAP_MIN = 5;
/** ห่างกันเกินกี่นาทีถึงแสดงเวลาคั่นกลางแชท */
export const TIME_DIVIDER_MIN = 15;

export function voiceLength(sec: number) {
  const t = Math.round(sec);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}

/** ชื่อที่แสดงในแชท: ชื่อเล่นที่ฉันตั้งเอง (ถ้ามี) ไม่งั้นชื่อจริง */
export function displayName(user: Pick<UserSummary, "id" | "name"> | undefined, nicknames: Record<string, string> | undefined) {
  if (!user) return "ผู้ใช้";
  return nicknames?.[user.id] || user.name;
}

export function otherOf(thread: ChatThread, users: UserSummary[] | undefined, meId: string | undefined) {
  const id = thread.participantIds.find((p) => p && p !== meId);
  return users?.find((u) => u.id === id);
}

/** โทรได้เฉพาะห้องที่ผูกกับงานซึ่งผู้ฝากชำระเงินแล้ว (กฎเดียวกับการเปิดเผยเบอร์/เลขห้อง) */
export function canCall(thread: ChatThread, task: Task | null | undefined) {
  return Boolean(thread.taskId && task && contactRevealed(task.status));
}

const isPlain = (m: ChatMessage | undefined) => Boolean(m && m.senderId !== "system" && !m.offerId);
const minutesBetween = (a: string, b: string) => Math.abs(new Date(b).getTime() - new Date(a).getTime()) / 60_000;

export type MessageRow = {
  message: ChatMessage;
  /** ข้อความก่อนหน้ามาจากคนเดียวกัน (อยู่กลุ่มเดียวกัน) */
  joinPrev: boolean;
  /** ข้อความถัดไปมาจากคนเดียวกัน */
  joinNext: boolean;
  /** แสดงเวลาคั่นก่อนข้อความนี้ */
  divider: boolean;
};

/** จัดกลุ่มข้อความติดกันจากผู้ส่งคนเดียวกัน (โชว์รูป+ชื่อครั้งเดียวที่ข้อความบนสุดของกลุ่ม แบบ IG) */
export function groupMessages(messages: ChatMessage[]): MessageRow[] {
  const joined = (a: ChatMessage | undefined, b: ChatMessage | undefined) =>
    Boolean(a && b && isPlain(a) && isPlain(b) && a.senderId === b.senderId && minutesBetween(a.at, b.at) <= GROUP_GAP_MIN);
  return messages.map((m, i) => {
    const prev = messages[i - 1];
    return {
      message: m,
      joinPrev: joined(prev, m),
      joinNext: joined(m, messages[i + 1]),
      divider: !prev || minutesBetween(prev.at, m.at) > TIME_DIVIDER_MIN,
    };
  });
}
