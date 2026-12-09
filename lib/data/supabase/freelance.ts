/**
 * ฟรีแลนซ์บนฐานจริง (โหมด supabase) — ย้ายทีละส่วนจาก mock (lib/data/supabase/bridge.ts) ตามชีต "Freelance"
 *
 * เปิดใช้ด้วย NEXT_PUBLIC_FREELANCE_DB=1 · ไม่ตั้ง = ฟรีแลนซ์ทั้งหมดยังอยู่บน mock เหมือนเดิม (เว็บจริงไม่พังระหว่างย้าย)
 *
 * ขั้นที่ 1 (migration 20261210000900): listGigs, getGig — อ่านตรงจากตาราง gigs (RLS: ทุกคนอ่านได้)
 * ขั้นที่ 2 (migration 20261210001000): createGig, updateGig, setGigStatus — เขียนผ่าน /api/rpc (คัดกรองข้อความที่ server)
 * ขั้นที่ 3 (migration 20261210001100): openGigThread, requestQuote, listQuoteRequests — ห้องสอบถามบริการเป็นห้องแชทจริง (chat_threads.gig_id)
 * ขั้นที่ 4 (migration 20261210001200): listQuotes, sendQuote, acceptQuote, declineQuote — ยอมรับแล้วเป็นงาน kind 'freelance' ในตาราง tasks
 * ขั้นที่ 5 (migration 20261210001300): deliverWork, requestRevision · อนุมัติทีละงวดอยู่ใน release_task (releaseTask เดิม)
 */
import type { DataSource } from "@/lib/data/source";
import type { Gig, GigReview, MilestonePlan, PortfolioItem, Quote, QuoteRequest, QuoteStatus, SkillCategory, Tone, WorkMode } from "@/lib/data/types";
import { mapTask, type Row } from "@/lib/data/supabase/mappers";
import { sb, currentUserId, myBlockedIds } from "@/lib/data/supabase/session";
import { gigSearchText, matchesQuery } from "@/lib/search";
import { rpc } from "@/lib/data/supabase/rpc";

export { FREELANCE_DB } from "@/lib/data/supabase/freelance-flag";

type GigRow = {
  id: string;
  owner_id: string;
  category: string;
  custom_type: string | null;
  tags: string[] | null;
  mode: string;
  area: string | null;
  title: string;
  summary: string;
  description: string;
  emoji: string;
  tone: string;
  min_price: number;
  days: number;
  includes: string[] | null;
  recent_prices: number[] | null;
  portfolio: PortfolioItem[] | null;
  reviews: GigReview[] | null;
  rating: number | string;
  orders_done: number;
  response_hours: number;
  status: string;
  is_example: boolean;
  created_at: string;
};

const GIG_COLS =
  "id, owner_id, category, custom_type, tags, mode, area, title, summary, description, emoji, tone, min_price, days, includes, recent_prices, portfolio, reviews, rating, orders_done, response_hours, status, is_example, created_at";

export function mapGig(r: GigRow): Gig {
  const g: Gig = {
    id: r.id,
    ownerId: r.owner_id,
    category: r.category as SkillCategory,
    mode: r.mode as WorkMode,
    title: r.title,
    summary: r.summary,
    description: r.description,
    emoji: r.emoji,
    tone: r.tone as Tone,
    minPrice: r.min_price,
    days: r.days,
    includes: r.includes ?? [],
    portfolio: r.portfolio ?? [],
    reviews: r.reviews ?? [],
    rating: Number(r.rating),
    ordersDone: r.orders_done,
    responseHours: r.response_hours,
    createdAt: r.created_at,
    status: r.status === "paused" ? "paused" : "active",
  };
  if (r.custom_type) g.customType = r.custom_type;
  if (r.tags?.length) g.tags = r.tags;
  if (r.area) g.area = r.area;
  if (r.recent_prices?.length) g.recentPrices = r.recent_prices;
  if (r.is_example) g.isExample = true;
  return g;
}

type QuoteRequestRow = {
  id: string;
  thread_id: string;
  gig_id: string;
  buyer_id: string;
  seller_id: string;
  answers: { q: string; a: string }[] | null;
  detail: string;
  due_days: number;
  budget: number | null;
  mode: string;
  place: string | null;
  created_at: string;
};

export function mapQuoteRequest(r: QuoteRequestRow): QuoteRequest {
  const q: QuoteRequest = {
    id: r.id,
    threadId: r.thread_id,
    gigId: r.gig_id,
    buyerId: r.buyer_id,
    sellerId: r.seller_id,
    detail: r.detail,
    dueDays: r.due_days,
    mode: r.mode === "onsite" ? "onsite" : "online",
    createdAt: r.created_at,
  };
  if (r.answers?.length) q.answers = r.answers;
  if (r.budget) q.budget = r.budget;
  if (r.place) q.place = r.place;
  return q;
}

type QuoteRow = {
  id: string;
  thread_id: string;
  gig_id: string | null;
  seller_id: string;
  buyer_id: string;
  title: string;
  scope: string;
  price: number;
  days: number;
  revisions: number;
  milestones: MilestonePlan[] | null;
  meet_at: string | null;
  meet_place: string | null;
  status: string;
  decline_reason: string | null;
  task_id: string | null;
  created_at: string;
};

export function mapQuote(r: QuoteRow): Quote {
  const q: Quote = {
    id: r.id,
    threadId: r.thread_id,
    sellerId: r.seller_id,
    buyerId: r.buyer_id,
    title: r.title,
    scope: r.scope,
    price: r.price,
    days: r.days,
    revisions: r.revisions,
    status: r.status as QuoteStatus,
    createdAt: r.created_at,
  };
  if (r.gig_id) q.gigId = r.gig_id;
  if (r.milestones?.length) q.milestones = r.milestones.map((m) => ({ title: m.title, percent: Number(m.percent) }));
  if (r.meet_at) q.meetAt = new Date(r.meet_at).toISOString();
  if (r.meet_place) q.meetPlace = r.meet_place;
  if (r.decline_reason) q.declineReason = r.decline_reason;
  if (r.task_id) q.taskId = r.task_id;
  return q;
}

type FreelanceMethods =
  | "listGigs"
  | "getGig"
  | "createGig"
  | "updateGig"
  | "setGigStatus"
  | "openGigThread"
  | "requestQuote"
  | "listQuoteRequests"
  | "listQuotes"
  | "sendQuote"
  | "acceptQuote"
  | "declineQuote"
  | "deliverWork"
  | "requestRevision";

export const freelancePart: Pick<DataSource, FreelanceMethods> = {
  async listGigs(opts = {}) {
    let q = sb().from("gigs").select(GIG_COLS);
    if (!opts.includePaused) q = q.eq("status", "active");
    if (opts.category && opts.category !== "all") q = q.eq("category", opts.category);
    if (opts.ownerId) q = q.eq("owner_id", opts.ownerId);
    const uid = await currentUserId();
    const [{ data, error }, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    if (error) throw new Error(error.message);
    const text = opts.query?.trim().toLowerCase();
    return ((data ?? []) as GigRow[])
      .map(mapGig)
      .filter((g) => !blocked.has(g.ownerId))
      .filter((g) => !text || matchesQuery(gigSearchText(g), text))
      .sort((a, b) => b.ordersDone * b.rating - a.ordersDone * a.rating);
  },

  async getGig(id) {
    const { data, error } = await sb().from("gigs").select(GIG_COLS).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? mapGig(data as GigRow) : null;
  },

  async createGig(input) {
    const id = await rpc<string>("create_gig", { p_input: input });
    const g = await freelancePart.getGig(id);
    if (!g) throw new Error("เปิดบริการแล้ว แต่โหลดบริการไม่สำเร็จ ลองรีเฟรช");
    return g;
  },

  async updateGig(id, input) {
    await rpc("update_gig", { p_id: id, p_input: input });
  },

  async setGigStatus(id, status) {
    await rpc("set_gig_status", { p_id: id, p_status: status });
  },

  async openGigThread(gigId, opener) {
    return rpc<string>("open_gig_thread", { p_gig: gigId, p_opener: opener?.trim() || null });
  },

  async requestQuote(gigId, input) {
    return rpc<string>("request_quote", { p_gig: gigId, p_input: input });
  },

  async listQuoteRequests(threadId) {
    const { data, error } = await sb()
      .from("quote_requests")
      .select("id, thread_id, gig_id, buyer_id, seller_id, answers, detail, due_days, budget, mode, place, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return ((data ?? []) as QuoteRequestRow[]).map(mapQuoteRequest);
  },

  async listQuotes(threadId) {
    const { data, error } = await sb()
      .from("quotes")
      .select("id, thread_id, gig_id, seller_id, buyer_id, title, scope, price, days, revisions, milestones, meet_at, meet_place, status, decline_reason, task_id, created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return ((data ?? []) as QuoteRow[]).map(mapQuote);
  },

  async sendQuote(threadId, input) {
    return rpc<string>("send_quote", { p_thread: threadId, p_input: input });
  },

  async acceptQuote(quoteId) {
    const taskId = await rpc<string>("accept_quote", { p_quote: quoteId });
    const { data, error } = await sb().from("task_view").select("*").eq("id", taskId).maybeSingle();
    if (error || !data) throw new Error("ยอมรับแล้ว แต่โหลดงานไม่สำเร็จ ลองรีเฟรช");
    return mapTask(data as Row);
  },

  async declineQuote(quoteId, reason) {
    await rpc("decline_quote", { p_quote: quoteId, p_reason: reason?.trim() || null });
  },

  async deliverWork(taskId, input) {
    await rpc("deliver_work", { p_task: taskId, p_note: input.note, p_link: input.link?.trim() || null });
  },

  async requestRevision(taskId, note) {
    await rpc("request_revision", { p_task: taskId, p_note: note });
  },
};
