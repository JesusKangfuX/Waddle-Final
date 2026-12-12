/**
 * ส่วน session / ผู้ใช้ / ยืนยันตัวตน / ห่าน ของ DataSource (โหมด supabase)
 * ล็อกอินจริงผ่าน Supabase Auth: อีเมล OTP (คน มจธ.), Google/Facebook, เบอร์โทร
 * การเขียนทุกอย่างผ่าน rpc() (docs/BACKEND.md ข้อ 3)
 */
import type { DataSource } from "@/lib/data/source";
import type { Me, Review, Role, Session, UserSummary } from "@/lib/data/types";
import { createClient } from "@/lib/supabase/client";
import { KMUTT_EMAIL } from "@/lib/identity";
import { isPassportValid, normalizePassport, passwordProblem } from "@/lib/auth-rules";
import { emitChange } from "@/lib/data/supabase/bus";
import { rpc } from "@/lib/data/supabase/rpc";
import { mapAccount, mapReview, mapUser, type Row } from "@/lib/data/supabase/mappers";
import { uploadDataUrl } from "@/lib/data/supabase/uploads";
import { sameTurn } from "@/lib/data/dedupe";

export const sb = () => createClient();

/* ---------------- ผู้ใช้ปัจจุบัน (แคชไว้ อัปเดตเมื่อสถานะล็อกอินเปลี่ยน) ---------------- */
let cachedUid: string | null | undefined;
/** อีเมล/เบอร์จาก session ล่าสุด — getMe ใช้แทนการเรียก auth.getSession() ซ้ำ
 *  (auth.getSession() ต้องรอล็อกของ supabase-js · ตอนรีเฟรช token/แท็บอยู่เบื้องหลังเคยค้างหลายสิบวินาที ทำให้หน้าโหลดช้า) */
let cachedContact = { email: "", phone: "" };
let authHooked = false;

function rememberContact(user: { email?: string | null; phone?: string | null } | null | undefined) {
  cachedContact = { email: user?.email ?? "", phone: user?.phone ?? "" };
}

function hookAuth() {
  if (authHooked || typeof window === "undefined") return;
  authHooked = true;
  sb().auth.onAuthStateChange((_event, session) => {
    rememberContact(session?.user);
    const next = session?.user?.id ?? null;
    if (next !== cachedUid) {
      cachedUid = next;
      emitChange();
    }
  });
}

/** id ผู้ใช้ที่ล็อกอินอยู่ (uuid) หรือ null */
export async function currentUserId(): Promise<string | null> {
  hookAuth();
  if (cachedUid !== undefined) return cachedUid;
  const { data } = await sb().auth.getSession();
  cachedUid = data.session?.user?.id ?? null;
  rememberContact(data.session?.user);
  return cachedUid;
}

/** ให้ currentUserId() อ่าน session ใหม่ (หลังล็อกอิน/ออก) */
export function resetUserCache() {
  cachedUid = undefined;
}

/** ต้องล็อกอินก่อน */
export async function requireUserId(): Promise<string> {
  const uid = await currentUserId();
  if (!uid) throw new Error("กรุณาเข้าสู่ระบบก่อน");
  return uid;
}

/** คนที่ฉันบล็อกไว้ (ใช้ซ่อนของบนบอร์ด/รายการ เหมือน mock) */
export async function myBlockedIds(uid: string | null): Promise<Set<string>> {
  if (!uid) return new Set();
  // หลายรายการเรียกพร้อมกันตอนเปิดหน้า → ใช้คำขอเดียว (lib/data/dedupe.ts)
  const ids = await sameTurn(`blocked:${uid}`, async () => {
    // B-130: ซ่อนทั้งสองทาง (คนที่ฉันบล็อก + คนที่บล็อกฉัน) — RLS อ่านแถวที่คนอื่นบล็อกเราตรง ๆ ไม่ได้ จึงถามผ่านฟังก์ชันในฐาน
    const peers = await sb().rpc("my_block_peers");
    if (!peers.error && Array.isArray(peers.data)) return (peers.data as unknown[]).map((r) => String(typeof r === "object" && r ? ((r as Row).my_block_peers ?? Object.values(r as Row)[0]) : r));
    const { data } = await sb().from("user_blocks").select("blocked_id").eq("user_id", uid);
    return (data ?? []).map((r: Row) => String(r.blocked_id));
  });
  return new Set(ids);
}

/** error ของ supabase-js → ข้อความไทย */
function authError(e: { message?: string; status?: number; code?: string } | null, fallback: string): Error {
  const msg = e?.message ?? "";
  if (e?.status === 429 || /rate limit|too many/i.test(msg)) return new Error("ขอรหัสบ่อยเกินไป รอสักครู่แล้วลองใหม่");
  if (/expired|invalid|otp/i.test(msg)) return new Error("รหัสไม่ถูกต้องหรือหมดอายุ ขอรหัสใหม่อีกครั้ง");
  if (/already.*registered|already been registered|exists/i.test(msg)) return new Error("อีเมล/เบอร์นี้ผูกกับบัญชีอื่นแล้ว");
  if (/provider.*(not enabled|disabled)|unsupported provider/i.test(msg)) return new Error("ช่องทางนี้ยังไม่เปิดใช้งาน");
  if (/sms|phone provider/i.test(msg)) return new Error("ยังส่ง SMS ไม่ได้ในเวอร์ชันนี้ ใช้อีเมลหรือ Google แทน");
  return new Error(fallback);
}

/* ---------------- OTP ที่รอยืนยัน (เก็บในหน่วยความจำของแท็บ) ---------------- */
let pendingEmail: { email: string; change: boolean } | null = null;
let pendingPhone: { phone: string; change: boolean } | null = null;

/** 08x... → +668x... */
function toE164Thai(p: string) {
  return `+66${p.slice(1)}`;
}

const GUEST_ME: Me = {
  id: "",
  name: "ผู้เยี่ยมชม",
  faculty: "",
  tone: "ink",
  rating: 0,
  reviewCount: 0,
  antJobsDone: 0,
  verified: false,
  joinedAt: new Date(0).toISOString(),
  email: "",
  phone: "",
  account: mapAccount(null),
  requestsDone: 0,
};

async function afterAuthChange() {
  resetUserCache();
  await currentUserId();
  emitChange();
}

/** เข้าสู่ระบบด้วยอีเมล + รหัสผ่าน (บุคคลทั่วไป · D-122) */
async function passwordSignIn(email: string, password: string) {
  const { error } = await sb().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) {
    if (error.status === 429 || /rate limit|too many/i.test(error.message)) throw new Error("ลองบ่อยเกินไป รอสักครู่แล้วลองใหม่");
    if (/invalid login|invalid credentials|email not confirmed/i.test(error.message)) throw new Error("อีเมลหรือรหัสผ่านไม่ถูกต้อง");
    throw new Error("เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้ง");
  }
  await afterAuthChange();
}

async function loadSession(uid: string | null): Promise<Session> {
  if (!uid) {
    return { userId: "", loggedIn: false, role: "user", antOnline: false, blockedUserIds: [], pinnedThreadIds: [], nicknames: {}, evolution: null };
  }
  const [prefs, blocked] = await Promise.all([sb().from("user_prefs").select("*").eq("user_id", uid).maybeSingle(), myBlockedIds(uid)]);
  const p = (prefs.data ?? {}) as Row;
  return {
    userId: uid,
    loggedIn: true,
    role: (p.role === "ant" || p.role === "shop" ? p.role : "user") as Role,
    antOnline: Boolean(p.ant_online),
    blockedUserIds: [...blocked],
    pinnedThreadIds: ((p.pinned_thread_ids as string[] | null) ?? []).map(String),
    nicknames: (p.nicknames as Record<string, string> | null) ?? {},
    evolution: (p.evolution as Session["evolution"]) ?? null,
  };
}

async function loadMe(uid: string | null): Promise<Me> {
  if (!uid) return { ...GUEST_ME, account: mapAccount(null) };
  const [profile, account] = await Promise.all([sb().from("profiles").select("*").eq("id", uid).maybeSingle(), sb().from("accounts").select("*").eq("user_id", uid).maybeSingle()]);
  if (!profile.data) return { ...GUEST_ME, id: uid, account: mapAccount(account.data as Row | null) };
  const p = profile.data as Row;
  const a = (account.data ?? null) as Row | null;
  const user = mapUser(p);
  return {
    ...user,
    email: String(a?.email ?? cachedContact.email),
    phone: String(a?.phone ?? cachedContact.phone),
    account: mapAccount(a),
    requestsDone: Number(p.requests_done ?? 0),
    isAdmin: Boolean(p.is_admin),
    suspended: Boolean(p.suspended_at),
  };
}

export const sessionPart: Pick<
  DataSource,
  | "getSession"
  | "getMe"
  | "getUser"
  | "listUsers"
  | "listReviewsFor"
  | "setRole"
  | "setAntOnline"
  | "login"
  | "logout"
  | "blockUser"
  | "unblockUser"
  | "resetDemo"
  | "startEmailOtp"
  | "confirmEmailOtp"
  | "submitStudentCard"
  | "startPhoneOtp"
  | "confirmPhoneOtp"
  | "linkSocial"
  | "submitIdCard"
  | "signUpWithPassword"
  | "signInWithPassword"
  | "signInWithGoogle"
  | "demoApproveVerification"
  | "demoSignInAs"
  | "bumpGoose"
  | "clearEvolution"
> = {
  async getSession(): Promise<Session> {
    const uid = await currentUserId();
    return sameTurn(`session:${uid ?? ""}`, () => loadSession(uid));
  },

  async getMe(): Promise<Me> {
    const uid = await currentUserId();
    return sameTurn(`me:${uid ?? ""}`, () => loadMe(uid));
  },

  async getUser(id: string): Promise<UserSummary | null> {
    if (!id) return null;
    const { data } = await sb().from("user_summary_view").select("*").eq("id", id).maybeSingle();
    return data ? mapUser(data as Row) : null;
  },

  async listUsers(): Promise<UserSummary[]> {
    const { data } = await sb().from("user_summary_view").select("*").order("joined_at", { ascending: true });
    return (data ?? []).map((r) => mapUser(r as Row));
  },

  async listReviewsFor(userId: string): Promise<Review[]> {
    const { data } = await sb().from("reviews").select("*").eq("to_id", userId).order("at", { ascending: false });
    return (data ?? []).map((r) => mapReview(r as Row));
  },

  async setRole(role) {
    await rpc("set_role", { p_role: role });
  },
  async setAntOnline(online) {
    await rpc("set_ant_online", { p_online: online });
  },

  /** ล็อกอินจริงเกิดที่หน้าล็อกอิน/ยืนยันตัวตน — ตรงนี้แค่อ่าน session ใหม่ */
  async login() {
    await afterAuthChange();
  },
  async logout() {
    await sb().auth.signOut();
    pendingEmail = null;
    pendingPhone = null;
    await afterAuthChange();
  },

  async blockUser(userId) {
    await rpc("block_user", { p_user: userId });
  },
  async unblockUser(userId) {
    await rpc("unblock_user", { p_user: userId });
  },
  /** ปุ่มรีเซ็ตข้อมูลเดโม: รีเซ็ตทั้งฐาน (demo_reset) แล้วตั้งโหมด · ได้เฉพาะบัญชีตัวอย่าง + ALLOW_DEMO_RPC=true + รหัส DEMO_RESET_KEY */
  async resetDemo(mode, resetKey) {
    await rpc("demo_reset_by", { p_mode: mode ?? null, p_reset_key: resetKey ?? "" });
    resetUserCache();
  },

  /* ---------------- ยืนยันตัวตน ---------------- */

  /** ส่งรหัส 6 หลักไปที่อีเมล มจธ. (ไม่แสดงรหัสบนจอแล้ว) — คืน "" */
  async startEmailOtp(email) {
    const e = email.trim().toLowerCase();
    if (!KMUTT_EMAIL.test(e)) throw new Error("ใช้อีเมลที่ลงท้ายด้วย kmutt.ac.th เท่านั้น");
    const uid = await currentUserId();
    if (uid) {
      const { data } = await sb().auth.getSession();
      const current = data.session?.user?.email?.toLowerCase();
      if (current === e) {
        // อีเมลเดิมของบัญชีนี้ → ขอรหัสเพื่อยืนยันอีกครั้ง
        const { error } = await sb().auth.signInWithOtp({ email: e, options: { shouldCreateUser: false } });
        if (error) throw authError(error, "ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
        pendingEmail = { email: e, change: false };
      } else {
        const { error } = await sb().auth.updateUser({ email: e });
        if (error) throw authError(error, "ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
        pendingEmail = { email: e, change: true };
      }
    } else {
      const { error } = await sb().auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
      if (error) throw authError(error, "ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
      pendingEmail = { email: e, change: false };
    }
    return "";
  },

  async confirmEmailOtp(code) {
    if (!pendingEmail) throw new Error("ขอรหัสใหม่อีกครั้ง");
    const token = code.trim();
    if (!/^\d{6}$/.test(token)) throw new Error("รหัสไม่ถูกต้อง");
    const { error } = await sb().auth.verifyOtp({
      email: pendingEmail.email,
      token,
      type: pendingEmail.change ? "email_change" : "email",
    });
    if (error) throw authError(error, "รหัสไม่ถูกต้อง");
    pendingEmail = null;
    await afterAuthChange();
  },

  async submitStudentCard(studentId, photo) {
    const sid = studentId.trim();
    if (!/^\d{11}$/.test(sid)) throw new Error("รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก");
    if (!photo) throw new Error("แนบรูปบัตรนักศึกษา");
    const uid = await requireUserId();
    const path = await uploadDataUrl("id-docs", `${uid}/`, photo);
    await rpc("submit_student_card", { p_student_id: sid, p_doc_path: path });
  },

  async startPhoneOtp(phone) {
    const p = phone.replace(/\D/g, "");
    if (!/^0\d{9}$/.test(p)) throw new Error("เบอร์โทรต้องเป็นตัวเลข 10 หลัก ขึ้นต้นด้วย 0");
    const e164 = toE164Thai(p);
    const uid = await currentUserId();
    if (uid) {
      const { error } = await sb().auth.updateUser({ phone: e164 });
      if (error) throw authError(error, "ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
      pendingPhone = { phone: e164, change: true };
    } else {
      const { error } = await sb().auth.signInWithOtp({ phone: e164 });
      if (error) throw authError(error, "ส่งรหัสไม่สำเร็จ ลองอีกครั้ง");
      pendingPhone = { phone: e164, change: false };
    }
    return "";
  },

  async confirmPhoneOtp(code) {
    if (!pendingPhone) throw new Error("ขอรหัสใหม่อีกครั้ง");
    const token = code.trim();
    if (!/^\d{4,8}$/.test(token)) throw new Error("รหัสไม่ถูกต้อง");
    const { error } = await sb().auth.verifyOtp({
      phone: pendingPhone.phone,
      token,
      type: pendingPhone.change ? "phone_change" : "sms",
    });
    if (error) throw authError(error, "รหัสไม่ถูกต้อง");
    pendingPhone = null;
    await afterAuthChange();
  },

  /** ผูก Google/Facebook (ล็อกอินอยู่) หรือเข้าสู่ระบบด้วยบัญชีนั้น — เบราว์เซอร์จะเด้งไปหน้าผู้ให้บริการ */
  async linkSocial(provider) {
    const redirectTo = `${window.location.origin}/auth/callback?next=/verify`;
    const uid = await currentUserId();
    const { error } = uid ? await sb().auth.linkIdentity({ provider, options: { redirectTo } }) : await sb().auth.signInWithOAuth({ provider, options: { redirectTo } });
    if (error) throw authError(error, "เชื่อมบัญชีไม่สำเร็จ ลองอีกครั้ง");
  },

  async submitIdCard(idNumber, cardPhoto, selfie, consent, docType = "thai_id", country) {
    if (!consent) throw new Error("ต้องยินยอมให้ตรวจข้อมูลเอกสารก่อน");
    if (!cardPhoto || !selfie) throw new Error("แนบรูปเอกสารและรูปถ่ายคู่เอกสาร");
    const passport = docType === "passport";
    if (passport && !isPassportValid(idNumber)) throw new Error("เลขพาสปอร์ตต้องเป็นตัวอักษรหรือตัวเลข 6–9 ตัว");
    if (passport && !country?.trim()) throw new Error("ระบุประเทศที่ออกพาสปอร์ต");
    const uid = await requireUserId();
    const [cardPath, selfiePath] = await Promise.all([uploadDataUrl("id-docs", `${uid}/`, cardPhoto), uploadDataUrl("id-docs", `${uid}/`, selfie)]);
    await rpc("submit_id_card", {
      p_id_number: passport ? normalizePassport(idNumber) : idNumber.replace(/\D/g, ""),
      p_card_path: cardPath,
      p_selfie_path: selfiePath,
      p_consent: consent,
      p_doc_type: docType,
      ...(passport ? { p_country: country?.trim() } : {}),
    });
  },

  async signUpWithPassword(email, password, name) {
    const problem = passwordProblem(password);
    if (problem) throw new Error(problem);
    let res: Response;
    try {
      res = await fetch("/api/auth/signup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password, name: name.trim() }),
      });
    } catch {
      throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง");
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(body.error ?? "สมัครไม่สำเร็จ ลองอีกครั้ง");
    await passwordSignIn(email, password);
  },

  async signInWithPassword(email, password) {
    await passwordSignIn(email, password);
  },

  async signInWithGoogle(next = "/onboarding") {
    const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/onboarding";
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(safe)}`;
    const { error } = await sb().auth.signInWithOAuth({ provider: "google", options: { redirectTo } });
    if (error) {
      if (/provider.*(not enabled|disabled)|unsupported provider/i.test(error.message)) {
        throw new Error("ยังไม่ได้เปิดเข้าสู่ระบบด้วย Google ในระบบนี้ ใช้อีเมล + รหัสผ่านแทนก่อน");
      }
      throw new Error("เข้าสู่ระบบด้วย Google ไม่สำเร็จ ลองอีกครั้ง");
    }
    return true;
  },

  async demoApproveVerification() {
    await rpc("demo_approve_verification");
  },

  /** DEMO: เข้าใช้เป็นบัญชีตัวอย่าง (ต้องตั้ง ALLOW_DEMO_RPC=true ฝั่งเซิร์ฟเวอร์) */
  async demoSignInAs(persona, via) {
    let res: Response;
    try {
      res = await fetch("/api/auth/demo", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ persona, via }),
      });
    } catch {
      throw new Error("เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง");
    }
    const body = (await res.json().catch(() => ({}))) as { error?: string; access_token?: string; refresh_token?: string };
    if (!res.ok || !body.access_token || !body.refresh_token) {
      throw new Error(body.error ?? "เข้าบัญชีตัวอย่างไม่ได้ในเวอร์ชันนี้ — ล็อกอินด้วยอีเมลหรือ Google");
    }
    // ตั้ง session ใน client (เก็บลง cookie ให้ proxy/เซิร์ฟเวอร์อ่านได้ด้วย)
    const { error } = await sb().auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
    if (error) throw new Error("เข้าบัญชีตัวอย่างไม่สำเร็จ ลองอีกครั้ง");
    await afterAuthChange();
  },

  /* ---------------- ห่าน ---------------- */
  async bumpGoose(track, by = 1) {
    await rpc("bump_goose", { p_track: track, p_by: by });
  },
  async clearEvolution() {
    await rpc("clear_evolution");
  },
};
