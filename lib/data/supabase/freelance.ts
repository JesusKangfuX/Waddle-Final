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
 * ขั้นที่ 8 (migration 20261210001600): ปุ่ม DEMO — demoCustomerInquiry, demoSellerQuote, demoBuyerAcceptQuote, demoClientAcceptProposal
 * ขั้นที่ 7 (migration 20261210001500): โพสต์หาฟรีแลนซ์ + ข้อเสนอ — createJobPost … acceptProposal · freelanceOutgoing() ให้ listMyOutgoing
 */
import { avgRating } from "@/lib/rating";
import type { DataSource } from "@/lib/data/source";
import type { BudgetRange, Gig, GigReview, JobPost, MilestonePlan, PortfolioItem, Proposal, Quote, QuoteRequest, QuoteStatus, SkillCategory, Tone, WorkMode } from "@/lib/data/types";
import type { OutgoingOffer } from "@/lib/data/source";
import { SKILL_EMOJI } from "@/lib/skills";
import { mapTask, type Row } from "@/lib/data/supabase/mappers";
import { sb, currentUserId, myBlockedIds, requireUserId } from "@/lib/data/supabase/session";
import { publicImage } from "@/lib/data/supabase/uploads";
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
    // ดาวคิดจากรีวิวจริงเสมอ (P-02) — คอลัมน์ gigs.rating ของบริการตัวอย่างตั้งไว้ล่วงหน้า ไม่ตรงกับรีวิว
    rating: avgRating(r.reviews ?? []),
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
  | "requestRevision"
  | "createJobPost"
  | "updateJobPost"
  | "closeJobPost"
  | "deleteJobPost"
  | "listMyJobPosts"
  | "getJobPost"
  | "listJobBoard"
  | "sendProposal"
  | "withdrawProposal"
  | "listProposals"
  | "acceptProposal"
  | "demoCustomerInquiry"
  | "demoSellerQuote"
  | "demoBuyerAcceptQuote"
  | "demoClientAcceptProposal";

type JobPostRow = {
  id: string;
  requester_id: string;
  category: string;
  custom_type: string | null;
  mode: string;
  place: string | null;
  meet_at: string | null;
  title: string;
  detail: string;
  references_text: string | null;
  answers: { q: string; a: string }[] | null;
  budget_range: string;
  fixed_price: number | null;
  due_days: number;
  status: string;
  task_id: string | null;
  created_at: string;
  edited_at: string | null;
  expires_at: string;
};
const JOB_COLS =
  "id, requester_id, category, custom_type, mode, place, meet_at, title, detail, references_text, answers, budget_range, fixed_price, due_days, status, task_id, created_at, edited_at, expires_at";

export function mapJobPost(r: JobPostRow): JobPost {
  const j: JobPost = {
    id: r.id,
    requesterId: r.requester_id,
    category: r.category as SkillCategory,
    mode: r.mode === "onsite" ? "onsite" : "online",
    title: r.title,
    detail: r.detail,
    budgetRange: r.budget_range as BudgetRange,
    dueDays: r.due_days,
    status: r.status as JobPost["status"],
    createdAt: r.created_at,
    expiresAt: r.expires_at,
  };
  if (r.custom_type) j.customType = r.custom_type;
  if (r.place) j.place = r.place;
  if (r.meet_at) j.meetAt = new Date(r.meet_at).toISOString();
  if (r.references_text) j.references = r.references_text;
  if (r.answers?.length) j.answers = r.answers;
  if (r.fixed_price) j.fixedPrice = r.fixed_price;
  if (r.edited_at) j.editedAt = r.edited_at;
  if (r.task_id) j.taskId = r.task_id;
  return j;
}

type ProposalRow = {
  id: string;
  job_id: string;
  freelancer_id: string;
  price: number;
  days: number;
  scope: string[] | null;
  revisions: number;
  milestones: MilestonePlan[] | null;
  message: string;
  gig_id: string | null;
  quick: boolean;
  status: string;
  created_at: string;
};
const PROPOSAL_COLS = "id, job_id, freelancer_id, price, days, scope, revisions, milestones, message, gig_id, quick, status, created_at";

export function mapProposal(r: ProposalRow): Proposal {
  const p: Proposal = {
    id: r.id,
    jobId: r.job_id,
    freelancerId: r.freelancer_id,
    price: r.price,
    days: r.days,
    scope: r.scope ?? [],
    revisions: r.revisions,
    message: r.message,
    status: r.status as Proposal["status"],
    createdAt: r.created_at,
  };
  if (r.milestones?.length) p.milestones = r.milestones.map((m) => ({ title: m.title, percent: Number(m.percent) }));
  if (r.gig_id) p.gigId = r.gig_id;
  if (r.quick) p.quick = true;
  return p;
}

async function fetchJobPost(id: string): Promise<JobPost | null> {
  const { data, error } = await sb().from("job_posts").select(JOB_COLS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapJobPost(data as JobPostRow) : null;
}

async function fetchTask(id: string) {
  const { data, error } = await sb().from("task_view").select("*").eq("id", id).maybeSingle();
  if (error || !data) throw new Error("บันทึกแล้ว แต่โหลดงานไม่สำเร็จ ลองรีเฟรช");
  return mapTask(data as Row);
}

/** ใบเสนอราคา + ข้อเสนอที่ฉันส่งไป ยังรอลูกค้าตอบ (ฝั่งฟรีแลนซ์ · รวมกับข้อเสนอค่าหิ้วใน index.ts) */
export async function freelanceOutgoing(): Promise<OutgoingOffer[]> {
  const uid = await currentUserId();
  if (!uid) return [];
  const [quotes, props] = await Promise.all([
    sb().from("quotes").select("id, thread_id, gig_id, buyer_id, title, price, days, created_at").eq("seller_id", uid).eq("status", "active"),
    sb().from("proposals").select("id, job_id, price, days, created_at").eq("freelancer_id", uid).eq("status", "active"),
  ]);
  const qs = (quotes.data ?? []) as { id: string; thread_id: string; gig_id: string | null; buyer_id: string; title: string; price: number; days: number; created_at: string }[];
  const ps = (props.data ?? []) as { id: string; job_id: string; price: number; days: number; created_at: string }[];
  const gigIds = [...new Set(qs.map((q) => q.gig_id).filter((x): x is string => Boolean(x)))];
  const jobIds = [...new Set(ps.map((p) => p.job_id))];
  const [gigs, jobs] = await Promise.all([
    gigIds.length ? sb().from("gigs").select("id, category").in("id", gigIds) : Promise.resolve({ data: [] }),
    jobIds.length ? sb().from("job_posts").select("id, requester_id, title, category, status").in("id", jobIds) : Promise.resolve({ data: [] }),
  ]);
  const gigCat = new Map(((gigs.data ?? []) as { id: string; category: SkillCategory }[]).map((g) => [g.id, g.category]));
  const jobById = new Map(((jobs.data ?? []) as { id: string; requester_id: string; title: string; category: SkillCategory; status: string }[]).map((j) => [j.id, j]));
  const out: OutgoingOffer[] = qs.map((q) => {
    const cat = q.gig_id ? gigCat.get(q.gig_id) : undefined;
    return {
      kind: "quote",
      id: q.id,
      title: q.title,
      price: q.price,
      days: q.days,
      at: new Date(q.created_at).toISOString(),
      href: `/chat/${q.thread_id}`,
      customerId: q.buyer_id,
      emoji: cat ? SKILL_EMOJI[cat] : "💼",
    };
  });
  for (const p of ps) {
    const j = jobById.get(p.job_id);
    if (!j || j.status !== "open") continue;
    out.push({
      kind: "proposal",
      id: p.id,
      title: j.title,
      price: p.price,
      days: p.days,
      at: new Date(p.created_at).toISOString(),
      href: `/freelance/jobs/${j.id}`,
      jobId: j.id,
      customerId: j.requester_id,
      emoji: SKILL_EMOJI[j.category],
    });
  }
  return out;
}

/** รูปผลงานที่ถ่าย/เลือกจากเครื่อง (data URL) → อัปโหลดขึ้น banners/<ฉัน>/ แล้วส่ง URL ให้ฐาน (frontend2) */
async function withPortfolioPhotos<T extends { portfolio: { photo?: string }[] }>(input: T): Promise<T> {
  if (!input.portfolio.some((p) => p.photo?.startsWith("data:"))) return input;
  const uid = await requireUserId();
  const portfolio = await Promise.all(input.portfolio.map(async (p) => ({ ...p, photo: await publicImage(uid, p.photo) })));
  return { ...input, portfolio };
}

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
    const id = await rpc<string>("create_gig", { p_input: await withPortfolioPhotos(input) });
    const g = await freelancePart.getGig(id);
    if (!g) throw new Error("เปิดบริการแล้ว แต่โหลดบริการไม่สำเร็จ ลองรีเฟรช");
    return g;
  },

  async updateGig(id, input) {
    await rpc("update_gig", { p_id: id, p_input: await withPortfolioPhotos(input) });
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
    return fetchTask(taskId);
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

  async createJobPost(input) {
    const id = await rpc<string>("create_job_post", { p_input: input });
    const j = await fetchJobPost(id);
    if (!j) throw new Error("โพสต์แล้ว แต่โหลดโพสต์ไม่สำเร็จ ลองรีเฟรช");
    return j;
  },

  async updateJobPost(id, input) {
    await rpc("update_job_post", { p_id: id, p_input: input });
  },

  async closeJobPost(id) {
    await rpc("close_job_post", { p_id: id });
  },

  async deleteJobPost(id) {
    await rpc("delete_job_post", { p_id: id });
  },

  async listMyJobPosts() {
    const uid = await currentUserId();
    if (!uid) return [];
    const { data, error } = await sb().from("job_posts").select(JOB_COLS).eq("requester_id", uid).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return ((data ?? []) as JobPostRow[]).map(mapJobPost);
  },

  getJobPost: (id) => fetchJobPost(id),

  async listJobBoard() {
    const uid = await currentUserId();
    let q = sb().from("job_posts").select(JOB_COLS).eq("status", "open").order("created_at", { ascending: false });
    if (uid) q = q.neq("requester_id", uid);
    const [{ data, error }, blocked] = await Promise.all([q, myBlockedIds(uid)]);
    if (error) throw new Error(error.message);
    return ((data ?? []) as JobPostRow[]).map(mapJobPost).filter((j) => !blocked.has(j.requesterId));
  },

  async sendProposal(jobId, input) {
    return rpc<string>("send_proposal", { p_job: jobId, p_input: input });
  },

  async withdrawProposal(id) {
    await rpc("withdraw_proposal", { p_id: id });
  },

  async listProposals(jobId) {
    const uid = await currentUserId();
    const [{ data, error }, blocked] = await Promise.all([sb().from("proposals").select(PROPOSAL_COLS).eq("job_id", jobId), myBlockedIds(uid)]);
    if (error) throw new Error(error.message);
    return ((data ?? []) as ProposalRow[])
      .map(mapProposal)
      .filter((p) => !blocked.has(p.freelancerId))
      .sort((a, b) => a.price - b.price);
  },

  async acceptProposal(proposalId) {
    const taskId = await rpc<string>("accept_proposal", { p_id: proposalId });
    return fetchTask(taskId);
  },

  /* DEMO: กดแทนบัญชีตัวอย่างเท่านั้น (ฝั่ง DB ตรวจซ้ำ) */
  demoCustomerInquiry: (gigId) => rpc<string>("demo_customer_inquiry", { p_gig: gigId }),
  demoSellerQuote: (threadId) => rpc<string>("demo_seller_quote", { p_thread: threadId }),
  demoBuyerAcceptQuote: (quoteId) => rpc<string>("demo_buyer_accept_quote", { p_quote: quoteId }),
  demoClientAcceptProposal: (proposalId) => rpc<string>("demo_client_accept_proposal", { p_id: proposalId }),
};
