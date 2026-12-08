"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Mic, PencilLine, Search, MoreHorizontal, Phone, SendHorizontal, ShieldAlert, Trash2, TriangleAlert, Users } from "lucide-react";
import { ArtTile, ArtGlyph } from "@/components/ui/task-art";
import { data, useMutation, useQuery, type ChatThread, type JobPost, type Offer, type Store, type Task, type UserSummary } from "@/lib/data";
import { canCall, displayName, groupMessages, MAX_VOICE_SEC, otherOf, voiceLength } from "@/lib/chat";
import { detectContact } from "@/lib/moderation";
import { REQUEST_STATUS_META } from "@/lib/requests";
import { isClosed } from "@/lib/status";
import { baht, clock, dateTime, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { useCapabilities, useRunnerMode } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { SafetyActions } from "@/components/ui/safety-actions";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-tracker";
import { TopBar } from "@/components/ui/top-bar";
import { ChatOptionsSheet } from "@/features/chat/chat-options";
import { useVoiceRecorder, VoiceMessage } from "@/features/chat/voice";
import { OfferCard } from "@/features/request/offer-card";
import { QuoteCard, QuoteFormSheet } from "@/features/freelance/quote-card";
import { QuoteRequestCard, QuoteRequestSheet } from "@/features/freelance/quote-request";
import type { Quote } from "@/lib/data";
import { OfferFormSheet } from "@/features/request/offer-form";
import { ProductArt } from "@/components/ui/market-art";
import { jobPriceShort, SKILL_EMOJI } from "@/lib/skills";
import { cn } from "@/lib/utils";

/** C1 รายการแชท (ทุกห้องผูกกับงานหรือประกาศ) — ⋯ ปักหมุด/ตั้งชื่อเล่น */
export function ChatListScreen() {
  const { data: threads, loading } = useQuery("threads", () => data.listThreads());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  // บทบาทของฉันในห้องที่ผูกกับงาน (ฉันจ้าง / ฉันรับงาน) + ห้องคุยเรื่องโพสต์หาฟรีแลนซ์
  const { data: myTasks } = useQuery("my-tasks", () => data.listMyTasks());
  const { data: myJobs } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: myShop } = useQuery("my-shop", () => data.getMyShop());
  const { data: board } = useQuery("job-board", () => data.listJobBoard());
  const { data: myPosts } = useQuery("my-job-posts", () => data.listMyJobPosts());
  const posts = [...(board ?? []), ...(myPosts ?? [])];
  // แยกแชทตามโหมด (D-058): จ้าง/ฝากงาน = ฝั่งที่ฉันจ้าง ฝาก ซื้อ · รับงาน = ฝั่งที่ฉันรับงาน ขาย ตอบลูกค้า
  const runnerMode = useRunnerMode();
  const { caps } = useCapabilities();
  const { data: myGigs } = useQuery(me ? `gigs:owner:${me.id}` : null, () => data.listGigs({ ownerId: me?.id }));
  const { data: myRequests } = useQuery("my-requests", () => data.listMyRequests());
  const { data: listings } = useQuery("listings:all:", () => data.listListings({}));
  const sideCtx = {
    myJobs,
    myGigIds: new Set((myGigs ?? []).map((g) => g.id)),
    myRequestIds: new Set((myRequests ?? []).map((r) => r.id)),
    myListingIds: new Set((listings ?? []).filter((l) => l.sellerId === me?.id).map((l) => l.id)),
    posts,
    meId: me?.id,
  };
  const mySide: ChatSide = runnerMode ? "provider" : "customer";
  const mine = (threads ?? []).filter((t) => chatSideOf(t, sideCtx) === mySide);
  const otherUnread = (threads ?? []).filter((t) => chatSideOf(t, sideCtx) !== mySide).reduce((n, t) => n + t.unread, 0);
  const badgeOf = (t: ChatThread) => threadBadge(t, { myTasks, myJobs, myShop, posts });
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuThread = threads?.find((t) => t.id === menuId);
  const menuOther = menuThread ? otherOf(menuThread, users, me?.id) : undefined;
  // หมวดแชทเป็นตัวกรองด้านบน (D-068) · ปักหมุดไม่ใช่หมวด — แชทที่ปักหมุดลอยขึ้นบนสุดในทุกหมวด
  // ?group=inquiry จากการ์ดบริการ (D-099) → เปิดมาที่หมวดนั้นเลย
  const groupParam = useSearchParams().get("group");
  const [group, setGroup] = useState<ChatGroup | "all">(() => CHAT_GROUPS.find((g) => g.key === groupParam)?.key ?? "all");
  const groupOf = (t: ChatThread) => chatGroupOf(t, { myTasks, myJobs, posts });
  const groups = CHAT_GROUPS.filter((g) => mine.some((t) => groupOf(t) === g.key));
  const active = group !== "all" && groups.some((g) => g.key === group) ? group : "all";
  const inGroup = mine.filter((t) => active === "all" || groupOf(t) === active);
  // ค้นหาคน: ชื่อ · ชื่อเล่นที่ตั้งไว้ · ชื่อห้อง/งาน · ข้อความล่าสุด (ค้นข้ามทุกหมวด)
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = (t: ChatThread) => {
    const o = otherOf(t, users, me?.id);
    return [o?.name, session?.nicknames[o?.id ?? ""], t.title, t.lastMessage].some((x) => x?.toLowerCase().includes(q));
  };
  const base = q ? mine.filter(matches) : inGroup;
  const shown = [...base.filter((t) => t.pinned), ...base.filter((t) => !t.pinned)];
  const unreadOf = (k: ChatGroup | "all") => mine.filter((t) => k === "all" || groupOf(t) === k).reduce((n, t) => n + t.unread, 0);
  const chipLabel = (label: string, k: ChatGroup | "all") => {
    const u = unreadOf(k);
    return (
      <>
        {label}
        {u ? <span className="ml-1 grid min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-5 text-white">{u}</span> : null}
      </>
    );
  };

  return (
    <>
      <TopBar title="แชท" hideBack subtitle={runnerMode ? "โหมดรับงาน · งานที่รับ ลูกค้าที่ทักมา ของที่ขาย" : "โหมดจ้าง/ฝากงาน · งานที่จ้าง ฝาก และซื้อ"} />
      <div className="flex flex-col gap-5 px-4">
        {/* อีกโหมดมีแชทใหม่ → บอกเฉย ๆ ไม่มีปุ่มเปลี่ยนโหมด (เปลี่ยนได้ที่ ตั้งค่า ที่เดียว · D-059 · D-102) */}
        {otherUnread && (runnerMode || caps.canRun) ? (
          <p className="rounded-2xl bg-cream-deep px-3.5 py-2.5 text-sm text-ink-soft">
            <b className="text-ink">{otherUnread} ข้อความใหม่</b> ในโหมด{runnerMode ? "จ้าง/ฝากงาน" : "รับงาน"}
          </p>
        ) : null}
        {loading && !threads ? (
          <ListSkeleton rows={4} />
        ) : mine.length > 0 ? (
          <>
            <label className="relative block">
              <span className="sr-only">ค้นหาคนในแชท</span>
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-muted" aria-hidden />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหาชื่อคนหรือข้อความ"
                className="h-12 w-full rounded-2xl border border-ink/5 bg-white pl-12 pr-4 text-base shadow-soft outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
              />
            </label>
            {!q && groups.length > 1 ? (
              <div role="radiogroup" aria-label="หมวดแชท" className="no-scrollbar -mx-4 -mb-2 flex gap-2 overflow-x-auto px-4 pb-1">
                <Chip role="radio" selected={active === "all"} onClick={() => setGroup("all")} className="h-9 shrink-0 px-3.5">
                  {chipLabel("ทั้งหมด", "all")}
                </Chip>
                {groups.map((g) => (
                  <Chip key={g.key} role="radio" selected={active === g.key} onClick={() => setGroup(g.key)} className="h-9 shrink-0 px-3.5">
                    {chipLabel(g.label, g.key)}
                  </Chip>
                ))}
              </div>
            ) : null}
            {q && shown.length === 0 ? <EmptyState goose="searching" title="ไม่พบแชทที่ตรงกัน" description="ลองค้นด้วยชื่ออื่น หรือคำในข้อความ" /> : null}
            <ul className="flex flex-col gap-2" aria-label={active === "all" ? "แชททั้งหมด" : CHAT_GROUPS.find((g) => g.key === active)?.label}>
              {shown.map((t) => (
                <ThreadRow
                  key={t.id}
                  thread={t}
                  badge={badgeOf(t)}
                  other={otherOf(t, users, me?.id)}
                  nickname={session?.nicknames[otherOf(t, users, me?.id)?.id ?? ""]}
                  onMenu={() => setMenuId(t.id)}
                />
              ))}
            </ul>
            {!q ? <p className="pb-2 text-center text-xs text-ink-muted">กดค้างที่แชทเพื่อปักหมุด (ขึ้นบนสุดทุกหมวด) ตั้งชื่อเล่น หรือดูตัวเลือกอื่น</p> : null}
          </>
        ) : (
          <EmptyState
            goose="empty"
            title={runnerMode ? "ยังไม่มีแชทงานที่รับ" : "ยังไม่มีแชท"}
            description={runnerMode ? "ลูกค้าทักถามบริการ หรือคุณรับงาน/เสนอราคา แล้วแชทจะขึ้นที่นี่" : "แชทจะเปิดเองเมื่อมีคนรับงานของคุณ หรือเมื่อคุณทักฟรีแลนซ์/ผู้ขาย"}
          />
        )}
      </div>
      {menuThread ? (
        <ChatOptionsSheet
          thread={menuThread}
          other={menuOther}
          nickname={menuOther ? session?.nicknames[menuOther.id] : undefined}
          open
          onOpenChange={(v) => !v && setMenuId(null)}
        />
      ) : null}
    </>
  );
}

/**
 * หมวดแชท (D-056 → D-068) — ตัวกรองด้านบน "ทั้งหมด" + แยกตามว่าคุยเรื่องอะไร · ปักหมุดไม่ใช่หมวด
 */
type ChatGroup = "hiring" | "working" | "offers" | "inquiry" | "market" | "other" | "done";
type ChatSide = "customer" | "provider";

/** แชทนี้ฉันอยู่ฝั่งไหน — ผู้ให้บริการ: รับงาน/ขาย/ลูกค้าทักบริการของฉัน/ฉันเสนอราคา · ที่เหลือ = ผู้รับบริการ */
function chatSideOf(
  t: ChatThread,
  ctx: { myJobs?: Task[]; myGigIds: Set<string>; myRequestIds: Set<string>; myListingIds: Set<string>; posts: JobPost[]; meId?: string },
): ChatSide {
  if (t.taskId) return ctx.myJobs?.some((x) => x.id === t.taskId) ? "provider" : "customer";
  if (t.gigId) return ctx.myGigIds.has(t.gigId) ? "provider" : "customer";
  if (t.requestId) return ctx.myRequestIds.has(t.requestId) ? "customer" : "provider";
  if (t.listingId) return ctx.myListingIds.has(t.listingId) ? "provider" : "customer";
  const post = jobPostOf(t, ctx.posts);
  if (post) return post.requesterId === ctx.meId ? "customer" : "provider";
  return "customer";
}
const CHAT_GROUPS: { key: ChatGroup; label: string }[] = [
  { key: "hiring", label: "งานจ้าง/ฝากงาน" },
  { key: "working", label: "งานที่ฉันรับทำ" },
  { key: "offers", label: "ข้อเสนอ" },
  { key: "inquiry", label: "สอบถาม" },
  { key: "market", label: "ตลาด" },
  { key: "other", label: "อื่น ๆ" },
  { key: "done", label: "จบแล้ว" },
];
const ENDED: Task["status"][] = ["released", "cancelled", "expired"];

function chatGroupOf(t: ChatThread, ctx: { myTasks?: Task[]; myJobs?: Task[]; posts: JobPost[] }): ChatGroup {
  if (t.taskId) {
    const run = ctx.myJobs?.find((x) => x.id === t.taskId);
    const task = run ?? ctx.myTasks?.find((x) => x.id === t.taskId);
    if (task && ENDED.includes(task.status)) return "done";
    return run ? "working" : "hiring";
  }
  if (t.listingId) return "market";
  if (t.gigId) return "inquiry";
  if (t.requestId || jobPostOf(t, ctx.posts)) return "offers";
  return "other";
}

/** หัวห้อง: ห้องกลุ่ม = ปุ่มเปิดรายชื่อสมาชิก · ห้องส่วนตัว = ลิงก์ไปโปรไฟล์อีกฝ่าย */
function HeaderTarget({ group, href, label, onGroup, children }: { group: boolean; href: string; label: string; onGroup: () => void; children: React.ReactNode }) {
  const cls = "flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 pr-1 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30";
  return group ? (
    <button type="button" aria-label={label} onClick={onGroup} className={cls}>
      {children}
    </button>
  ) : (
    <Link href={href} aria-label={label} className={cls}>
      {children}
    </Link>
  );
}

type ThreadBadge = { label: string; tone: "orange" | "grass" | "sky" | "sun" };

/** ป้ายห้องแชท: ห้องงานบอกว่าฉันเป็นฝั่งไหน (ฉันจ้าง/ฉันรับงาน · ออเดอร์ร้าน = ฉันซื้อ/ฉันขาย) */
function threadBadge(
  t: ChatThread,
  ctx: { myTasks?: Task[]; myJobs?: Task[]; myShop?: Store | null; posts: JobPost[] },
): ThreadBadge {
  if (t.activityId) return { label: "กิจกรรม", tone: "grass" };
  if (t.group) return { label: "ห้องออเดอร์", tone: "sun" };
  if (t.taskId) {
    const run = ctx.myJobs?.find((x) => x.id === t.taskId);
    if (run) return { label: ctx.myShop && run.storeId === ctx.myShop.id ? "ฉันขาย" : "ฉันรับงาน", tone: "grass" };
    const hire = ctx.myTasks?.find((x) => x.id === t.taskId);
    if (hire) return { label: hire.kind === "food" && hire.fee === 0 && hire.storeId ? "ฉันซื้อ" : "งานจ้าง/ฝาก", tone: "orange" };
    return { label: "งาน", tone: "orange" };
  }
  if (t.gigId) return { label: "สอบถาม", tone: "sky" };
  if (t.requestId) return { label: "ข้อเสนอ", tone: "sky" };
  if (t.listingId) return { label: "ตลาด", tone: "sun" };
  if (jobPostOf(t, ctx.posts)) return { label: "โพสต์งาน", tone: "sky" };
  return { label: "ประกาศ", tone: "sun" };
}

/** ห้องที่เปิดจากโพสต์หาฟรีแลนซ์ (ทักถามผู้จ้าง / คุยก่อนเลือก) — ห้องไม่ได้เก็บ id โพสต์ จึงจับจากชื่อห้อง + ผู้โพสต์ */
function jobPostOf(t: ChatThread, posts: JobPost[]) {
  if (t.taskId || t.gigId || t.listingId || t.requestId) return undefined;
  return posts.find((p) => p.title === t.title && t.participantIds.includes(p.requesterId));
}

/** แถวแชท: แตะ = เปิดห้อง · กดค้าง (มือถือ) / คลิกขวา = ตัวเลือก · ปุ่มตัวเลือกซ่อนไว้ ขึ้นเมื่อใช้คีย์บอร์ด (D-062) */
function ThreadRow({ thread: t, badge, other, nickname, onMenu }: { thread: ChatThread; badge: ThreadBadge; other: UserSummary | undefined; nickname?: string; onMenu: () => void }) {
  const name = t.group ? t.title : nickname || other?.name || "ผู้ใช้";
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; fired: boolean; x: number; y: number }>({ fired: false, x: 0, y: 0 });
  const stop = () => {
    if (press.current.timer) clearTimeout(press.current.timer);
    press.current.timer = undefined;
  };
  return (
    <li className={cn("relative flex items-center rounded-xl border bg-white", t.pinned ? "border-orange-100" : "border-line")}>
      <Link
        href={`/chat/${t.id}`}
        onPointerDown={(e) => {
          stop();
          press.current = { fired: false, x: e.clientX, y: e.clientY };
          press.current.timer = setTimeout(() => {
            press.current.fired = true;
            onMenu();
          }, 500);
        }}
        onPointerMove={(e) => {
          if (Math.abs(e.clientX - press.current.x) + Math.abs(e.clientY - press.current.y) > 10) stop();
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => {
          e.preventDefault();
          stop();
          press.current.fired = true;
          onMenu();
        }}
        onClick={(e) => {
          if (press.current.fired) {
            e.preventDefault();
            press.current.fired = false;
          }
        }}
        className="flex min-w-0 flex-1 select-none items-center gap-3 rounded-xl p-3 outline-none [-webkit-touch-callout:none] hover:bg-ink/[0.02] focus-visible:ring-4 focus-visible:ring-orange-500/30"
      >
        {t.group ? (
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-sun-100 text-sun-700">
            <Users className="size-6" />
          </span>
        ) : other ? (
          <Avatar name={other.name} tone={other.tone} src={other.avatar} />
        ) : (
          <Avatar name="?" />
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {t.pinned ? <span role="img" aria-label="ปักหมุดไว้" className="shrink-0"><ArtGlyph emoji="📌" className="text-[14px]" /></span> : null}
            <span className="truncate font-bold text-ink">{name}</span>
            <Badge size="sm" tone={badge.tone} className="shrink-0">
              {badge.label}
            </Badge>
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {t.activityId ? `กลุ่มกิจกรรม (${t.participantIds.length} คน)` : t.group ? `ผู้ซื้อ · ผู้ขาย · ไรเดอร์ (${t.participantIds.length} คน)` : `${nickname ? `${other?.name} · ` : ""}${t.title}`}
          </span>
          <span className={cn("block truncate text-sm", t.unread ? "font-semibold text-ink" : "text-ink-soft")}>{t.lastMessage}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs text-ink-muted">{timeAgo(t.lastAt)}</span>
          {t.unread ? (
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
              {t.unread}
              <span className="sr-only"> ข้อความใหม่</span>
            </span>
          ) : null}
        </span>
      </Link>
      {/* ปุ่มธรรมดา (ไม่ใช้ Button ที่บังคับ relative/ขนาด) → ซ่อนจริง ไม่กินที่ในแถว · ขึ้นมุมขวาบนเมื่อโฟกัสด้วยคีย์บอร์ด */}
      <button
        type="button"
        aria-label={`ตัวเลือกแชทกับ ${name} เรื่อง ${t.title}`}
        onClick={onMenu}
        className="sr-only focus:not-sr-only focus:absolute focus:right-2 focus:top-2 focus:grid focus:size-9 focus:place-items-center focus:rounded-full focus:bg-white focus:text-ink focus:shadow-soft focus:outline-none focus:ring-4 focus:ring-orange-500/30"
      >
        <MoreHorizontal className="size-5" aria-hidden />
      </button>
    </li>
  );
}

/** ข้อความระบบตอนเปิดห้องด้วย openThread (ห้องตลาดแสดงกฎ "จ่ายเมื่อเห็นของ" · ห้องโพสต์งานแสดงการ์ดโพสต์แทน) */
const LISTING_SYSTEM_NOTE = "นัดรับที่จุดนัดรับ · ห้ามซื้อขายสินค้าต้องห้าม";

/** การ์ดโพสต์หาฟรีแลนซ์บนห้องแชท: ฝั่งฟรีแลนซ์มีทางลัดไปส่งข้อเสนอ ฝั่งผู้จ้างไปดูข้อเสนอ */
function JobPostContext({ post, mine }: { post: JobPost; mine: boolean }) {
  return (
    <div className="px-4 pt-2">
      <Card tone="sky" className="flex items-center gap-3 px-3 py-2.5">
        <ArtTile emoji={SKILL_EMOJI[post.category]} className="size-10 rounded-xl bg-white" artClassName="size-7" />
        <Link href={`/freelance/jobs/${post.id}`} className="min-w-0 flex-1 rounded-lg outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          <span className="block truncate text-sm font-semibold">โพสต์งาน: {post.title}</span>
          <span className="block truncate text-xs text-ink-soft">
            {jobPriceShort(post)} · อยากได้ภายใน {post.dueDays} วัน{post.status === "open" ? "" : post.status === "hired" ? " · จ้างแล้ว" : " · ปิดแล้ว"}
          </span>
        </Link>
        {post.status === "open" ? (
          <Button asChild size="sm" variant={mine ? "secondary" : "primary"} className="shrink-0">
            <Link href={`/freelance/jobs/${post.id}`}>{mine ? "ดูข้อเสนอ" : "ส่งข้อเสนอ"}</Link>
          </Button>
        ) : null}
      </Card>
    </div>
  );
}

/** เวลาคั่นกลางแชท: วันนี้แสดงแค่เวลา วันอื่นแสดงวันที่ด้วย */
function dividerLabel(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString() ? clock(iso) : dateTime(iso);
}

/** เบอร์ของอีกฝ่ายในงานนี้ (เดโม: เบอร์ตัวอย่าง) */
function phoneOf(task: Task | null | undefined, other: UserSummary | undefined, meId: string | undefined) {
  if (task && task.antId === meId) return task.contactPhone;
  return other?.phone;
}

/** C2 ห้องแชท: หัวโปรไฟล์ + โทร + ⋯ · ข้อความรวบกลุ่มแบบ IG · พิมพ์/อัดเสียง */
export function ChatThreadScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { data: thread, loading } = useQuery(`thread:${id}`, () => data.getThread(id));
  const { data: messages } = useQuery(`messages:${id}`, () => data.listMessages(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const taskId = thread?.taskId;
  const { data: task } = useQuery(taskId ? `task:${taskId}` : null, () => data.getTask(taskId ?? ""));
  const requestId = thread?.requestId;
  const { data: req } = useQuery(requestId ? `request:${requestId}` : null, () => data.getRequest(requestId ?? ""));
  const { data: offers } = useQuery(requestId ? `offers:${requestId}` : null, () => data.listOffers(requestId ?? ""));
  const gigId = thread?.gigId;
  const { data: gig } = useQuery(gigId ? `gig:${gigId}` : null, () => data.getGig(gigId ?? ""));
  const { data: quotes } = useQuery(gigId ? `quotes:${id}` : null, () => data.listQuotes(id));
  // คำขอใบเสนอราคา (D-094): ฟรีแลนซ์ตอบด้วยใบเสนอราคา · ฟอร์มเติมค่าจากคำขอล่าสุด
  const { data: quoteRequests } = useQuery(gigId ? `quote-requests:${id}` : null, () => data.listQuoteRequests(id));
  const latestRequest = quoteRequests?.at(-1);
  // มีใบเสนอราคาที่รอตอบอยู่ → ไม่ชวนส่ง/จำลองใบใหม่ซ้ำ · ใบเก่าที่ถูกปฏิเสธไม่บอก "รอใบใหม่" ถ้าใบใหม่มาแล้ว
  const pendingQuote = quotes?.some((q) => q.status === "active") ?? false;
  const latestQuoteId = quotes?.at(-1)?.id;
  const [requestForm, setRequestForm] = useState(false);
  // ห้องตลาด (นัดรับเอง): การ์ดสินค้า + กฎจ่ายเมื่อเห็นของ
  const listingId = thread?.listingId;
  const { data: listing } = useQuery(listingId ? `listing:${listingId}` : null, () => data.getListing(listingId ?? ""));
  // ห้องคุยเรื่องโพสต์หาฟรีแลนซ์: ?job=<id> จากหน้าโพสต์ หรือจับจากชื่อห้อง
  const plain = Boolean(thread && !thread.taskId && !thread.gigId && !thread.listingId && !thread.requestId && !thread.activityId);
  // ห้องกลุ่มของกิจกรรม: ผู้ชวน + รายชื่อสมาชิก (แตะหัวห้องเพื่อดู)
  const activityId = thread?.activityId;
  const { data: activity } = useQuery(activityId ? `activity:${activityId}` : null, () => data.getActivity(activityId ?? ""));
  const [membersOpen, setMembersOpen] = useState(false);
  const [nickEdit, setNickEdit] = useState<string | null>(null);
  const [nickDraft, setNickDraft] = useState("");
  const rename = useMutation(data.setNickname);
  const jobParam = searchParams.get("job");
  const { data: jobById } = useQuery(plain && jobParam ? `job-post:${jobParam}` : null, () => data.getJobPost(jobParam ?? ""));
  const { data: board } = useQuery(plain ? "job-board" : null, () => data.listJobBoard());
  const { data: myPosts } = useQuery(plain ? "my-job-posts" : null, () => data.listMyJobPosts());
  const jobPost = thread && plain ? jobPostOf(thread, [...(jobById ? [jobById] : []), ...(board ?? []), ...(myPosts ?? [])]) : undefined;
  const [quoteConfirm, setQuoteConfirm] = useState<Quote | null>(null);
  const [quoteForm, setQuoteForm] = useState(false);
  const acceptQuote = useMutation(data.acceptQuote);
  const demoQuote = useMutation(data.demoSellerQuote);
  // ข้อความตั้งต้นจากหน้าอื่น (เช่น นัดรับเอง → "สนใจ … ยังอยู่ไหม") — ยังไม่ส่งจนกว่าจะกดส่ง
  const draft = searchParams.get("draft");
  const [text, setText] = useState(draft ?? "");
  const [lastDraft, setLastDraft] = useState(draft);
  if (lastDraft !== draft) {
    setLastDraft(draft);
    if (draft) setText(draft);
  }
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const [editOffer, setEditOffer] = useState<Offer | null>(null);
  const send = useMutation(data.sendMessage);
  const sendVoice = useMutation(data.sendVoiceMessage);
  const block = useMutation(data.blockUser);
  const accept = useMutation(data.acceptOffer);
  const simAccept = useMutation(data.simulateRequesterAccept);
  const contactKind = detectContact(text);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recorder = useVoiceRecorder((v) => {
    if (thread) void sendVoice.mutate(thread.id, v);
  }, MAX_VOICE_SEC);

  useEffect(() => {
    if (thread?.unread) void data.markThreadRead(thread.id);
  }, [thread]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
    // การ์ดใบเสนอราคา/คำขอขึ้นหลังข้อมูลโหลด → เลื่อนอีกครั้งเมื่อมีการ์ดใหม่ (ไม่ให้ซ่อนใต้แถบล่าง)
  }, [messages?.length, quotes?.length, quoteRequests?.length]);

  if (loading && !thread) return <PageSkeleton />;
  if (!thread) return <EmptyState goose="error" title="ไม่พบห้องแชทนี้" />;
  const other = otherOf(thread, users, me?.id);
  const nickname = other ? session?.nicknames[other.id] : undefined;
  const name = thread.group ? thread.title : displayName(other, session?.nicknames);
  const nameOf = (userId: string) => displayName(users?.find((u) => u.id === userId), session?.nicknames);
  const callable = !thread.group && canCall(thread, task);
  const phone = phoneOf(task, other, me?.id);
  const rows = groupMessages(messages ?? []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    // ไม่ผ่านการคัดกรอง → คืนข้อความให้แก้ (toast บอกเหตุผลแล้ว)
    if (!(await send.mutate(thread.id, body)).ok) return setText(body);
    if (draft) router.replace(`/chat/${thread.id}`, { scroll: false });
  };
  // งานนี้อีกฝ่ายเป็นใคร (ใช้บอกว่าเบอร์เปิดหลังใครจ่าย)
  const payer = task?.kind === "freelance" ? "ผู้จ้าง" : task && task.kind === "food" && task.fee === 0 && task.storeId ? "ลูกค้า" : "คนฝาก";

  const callBlockedReason = !thread.taskId
    ? "ห้องนี้ยังไม่ได้ผูกกับงานที่ชำระเงิน คุยผ่านแชทหรือส่งข้อความเสียง แล้วนัดเจอที่จุดนัดรับเท่านั้น เพื่อความเป็นส่วนตัวของทั้งสองฝ่าย"
    : task && isClosed(task.status)
      ? "งานนี้จบแล้ว ปิดการโทรเพื่อความเป็นส่วนตัว ถ้ามีปัญหาใช้ปุ่มความปลอดภัย"
      : `เบอร์โทรเปิดให้หลัง${payer}ชำระเงิน (ระบบถือเงินไว้) — ระหว่างนี้คุยผ่านแชทหรือส่งข้อความเสียงได้`;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-0.5 border-b border-line bg-cream/95 px-1.5 py-2 backdrop-blur supports-[backdrop-filter]:bg-cream/85">
        <IconButton
          aria-label="ย้อนกลับ"
          icon={<ChevronLeft className="size-6" strokeWidth={2.2} />}
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/chat"))}
        />
        <HeaderTarget
          group={Boolean(thread.group)}
          href={other ? `/users/${other.id}` : "/chat"}
          label={thread.group ? `ดูสมาชิกในห้อง ${name}` : `ดูโปรไฟล์ ${name}`}
          onGroup={() => setMembersOpen(true)}
        >
          {thread.group ? (
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-sun-100 text-sun-700">
              <Users className="size-5" />
            </span>
          ) : other ? (
            <Avatar name={other.name} tone={other.tone} src={other.avatar} verified={other.verified} size="sm" />
          ) : (
            <Avatar name="?" size="sm" />
          )}
          <span className="min-w-0">
            <span className="flex items-center gap-1">
              <span className="truncate font-bold leading-tight text-ink">{name}</span>
              {thread.pinned ? <span role="img" aria-label="ปักหมุดไว้" className="shrink-0"><ArtGlyph emoji="📌" className="text-[14px]" /></span> : null}
            </span>
            <span className="block truncate text-xs text-ink-muted">
              {thread.activityId
                ? `กลุ่มกิจกรรม · ${thread.participantIds.length} คน · แตะเพื่อดูสมาชิก`
                : thread.group
                  ? `ผู้ซื้อ · ผู้ขาย · ไรเดอร์ (${thread.participantIds.length} คน) · แตะเพื่อดูสมาชิก`
                  : `${nickname ? `${other?.name} · ` : ""}${thread.title}`}
            </span>
          </span>
        </HeaderTarget>
        {thread.group ? null : (
          <IconButton
            aria-label={`โทรหา ${name}`}
            size="icon-sm"
            variant={callable ? "soft" : "ghost"}
            icon={<Phone />}
            onClick={() => setCallOpen(true)}
          />
        )}
        <IconButton aria-label="ความปลอดภัย: SOS รายงาน บล็อก" size="icon-sm" icon={<ShieldAlert />} onClick={() => setSafetyOpen(true)} />
        <IconButton aria-label="ตัวเลือกแชท" size="icon-sm" icon={<MoreHorizontal />} onClick={() => setMenuOpen(true)} />
      </header>

      {req && !task ? (
        <div className="px-4 pt-2">
          <Card asChild interactive tone="cream">
            <Link href={req.requesterId === me?.id ? `/request/${req.id}` : "/ant"} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">คำขอ: {req.title}</span>
                <span className="text-xs text-ink-soft">ตกลงราคาด้วยการ์ดข้อเสนอเท่านั้น</span>
              </span>
              <Badge tone={REQUEST_STATUS_META[req.status].tone} size="sm">
                {REQUEST_STATUS_META[req.status].label}
              </Badge>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </Card>
        </div>
      ) : null}
      {thread.listingId ? (
        <div className="flex flex-col gap-2 px-4 pt-2">
          {listing ? (
            <Card asChild interactive tone="cream">
              <Link href={`/market/${listing.id}`} className="flex items-center gap-3 px-3 py-2.5">
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
                  <ProductArt photo={listing.photo} category={listing.category} className={listing.photo ? "size-12" : "size-10"} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{listing.title}</span>
                  <span className="text-sm font-bold text-ink">{baht(listing.price)}</span>
                </span>
                <Badge size="sm" tone={listing.status === "available" ? "grass" : listing.status === "reserved" ? "sun" : "neutral"}>
                  {listing.status === "available" ? "ยังอยู่" : listing.status === "reserved" ? "ติดจอง" : "ขายแล้ว"}
                </Badge>
                <ChevronRight className="size-5 shrink-0" aria-hidden />
              </Link>
            </Card>
          ) : null}
          <p role="note" className="flex items-start gap-2 rounded-2xl bg-sun-100 px-3 py-2 text-xs text-ink-soft">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
            <span>
              <b className="text-ink">นัดรับเอง:</b> จ่ายเมื่อเห็นของจริงตอนเจอกันเท่านั้น ห้ามโอนก่อน · นัดที่จุดนัดรับ
            </span>
          </p>
        </div>
      ) : null}
      {jobPost ? <JobPostContext post={jobPost} mine={jobPost.requesterId === me?.id} /> : null}
      {gig && !task ? (
        <div className="px-4 pt-2">
          <Card asChild interactive tone="sky">
            <Link href={`/freelance/${gig.id}`} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {gig.ownerId === me?.id ? "ลูกค้าถามบริการของคุณ" : "สอบถามบริการ"}: {gig.title}
                </span>
                <span className="text-xs text-ink-soft">
                  {gig.ownerId === me?.id
                    ? `ถามให้ครบ แล้วส่งใบเสนอราคา · ตั้งแต่ ${baht(gig.minPrice)} (ราคาเริ่มต้นของคุณ)`
                    : `ราคาเริ่มต้น ${baht(gig.minPrice)} · รอใบเสนอราคา แล้วกดรับหรือปฏิเสธ · ยังไม่เก็บเงิน`}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </Card>
        </div>
      ) : null}
      {task ? (
        <div className="px-4 pt-2">
          <Card asChild interactive tone="orange">
            <Link href={task.antId === me?.id ? `/ant/jobs/${task.id}` : `/tasks/${task.id}`} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{task.title}</span>
                <span className="text-xs text-ink-soft">แตะเพื่อดูสถานะงาน</span>
              </span>
              <StatusBadge status={task.status} kind={task.kind} />
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </Card>
        </div>
      ) : null}

      <div role="log" aria-live="polite" aria-label="ข้อความ" className={cn("flex flex-1 flex-col px-4 pt-1", gig && !task ? "pb-16" : "pb-3")}>
        {rows.map(({ message: m, joinPrev, joinNext, divider }) => {
          const mine = m.senderId === me?.id;
          const sep = divider ? <p className="mb-1 mt-4 text-center text-xs font-medium text-ink-muted">{dividerLabel(m.at)}</p> : null;

          // ห้องตลาด/ห้องโพสต์งาน: ข้อความระบบกลาง ๆ ตอนเปิดห้องถูกแทนด้วยการ์ดด้านบน
          if (m.senderId === "system" && (thread.listingId || jobPost) && m.text === LISTING_SYSTEM_NOTE) return null;
          if (m.senderId === "system")
            return (
              <Fragment key={m.id}>
                {sep}
                <p className="mx-auto mt-3 max-w-[85%] rounded-full bg-cream-deep px-3 py-1 text-center text-xs font-medium text-ink-soft">{m.text}</p>
              </Fragment>
            );

          if (m.quoteRequestId) {
            const r = quoteRequests?.find((x) => x.id === m.quoteRequestId);
            if (!r) return null;
            const seller = gig?.ownerId === me?.id;
            return (
              <Fragment key={m.id}>
                {sep}
                <div className={cn("mt-3 flex w-[88%] flex-col gap-1", mine ? "self-end" : "self-start")}>
                  <p className="px-1 text-xs font-medium text-ink-muted">{mine ? "คุณขอใบเสนอราคา" : `${nameOf(m.senderId)} ขอใบเสนอราคา`}</p>
                  <QuoteRequestCard request={r} minPrice={gig?.minPrice} isSeller={seller} onQuote={seller && !task && !pendingQuote ? () => setQuoteForm(true) : undefined} />
                  <span className="px-1 text-xs text-ink-muted">{clock(m.at)}</span>
                </div>
              </Fragment>
            );
          }

          if (m.quoteId) {
            const q = quotes?.find((x) => x.id === m.quoteId);
            if (!q) return null;
            return (
              <Fragment key={m.id}>
                {sep}
                <div className={cn("mt-3 flex w-[88%] flex-col gap-1", mine ? "self-end" : "self-start")}>
                  <p className="px-1 text-xs font-medium text-ink-muted">{mine ? "ใบเสนอราคาของคุณ" : `ใบเสนอราคาจาก ${nameOf(m.senderId)}`}</p>
                  <QuoteCard quote={q} canRespond={q.buyerId === me?.id} isSeller={q.sellerId === me?.id} hasNewer={q.id !== latestQuoteId} onAccept={() => setQuoteConfirm(q)} />
                  <span className="px-1 text-xs text-ink-muted">{clock(m.at)}</span>
                </div>
              </Fragment>
            );
          }

          if (m.offerId) {
            const o = offers?.find((x) => x.id === m.offerId);
            if (!o) return null;
            const iAmRequester = req?.requesterId === me?.id;
            return (
              <Fragment key={m.id}>
                {sep}
                <div className={cn("mt-3 flex w-[88%] flex-col gap-1", mine ? "self-end" : "self-start")}>
                  <p className="px-1 text-xs font-medium text-ink-muted">{mine ? "ข้อเสนอของคุณ" : `ข้อเสนอจาก ${nameOf(m.senderId)}`}</p>
                  <OfferCard offer={o} ant={users?.find((u) => u.id === o.antId)} mode={iAmRequester ? "requester" : "plain"} onAccept={() => setConfirm(o)} />
                  {!iAmRequester && o.antId === me?.id && o.status === "active" ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => setEditOffer(o)}>
                        แก้ราคา
                      </Button>
                      <Button
                        size="sm"
                        variant="soft"
                        className="flex-1"
                        loading={simAccept.pending}
                        onClick={async () => {
                          const res = await simAccept.mutate(o.id);
                          if (res.ok) {
                            toast("คนฝากยอมรับข้อเสนอแล้ว รอคนฝากชำระเงิน", "success");
                            router.push(`/ant/jobs/${res.value}`);
                          }
                        }}
                      >
                        DEMO: คนฝากกดยอมรับ
                      </Button>
                    </div>
                  ) : null}
                  <span className="px-1 text-xs text-ink-muted">{clock(m.at)}</span>
                </div>
              </Fragment>
            );
          }

          const sender = users?.find((u) => u.id === m.senderId);
          const firstOfGroup = !joinPrev;
          return (
            <Fragment key={m.id}>
              {sep}
              {!mine && firstOfGroup ? <p className="mb-1 mt-3 pl-10 text-xs font-semibold text-ink-soft">{nameOf(m.senderId)}</p> : null}
              <div className={cn("flex items-start gap-2", mine ? "justify-end" : "justify-start", joinPrev ? "mt-0.5" : mine ? "mt-3" : "mt-0")}>
                {!mine ? (
                  <span className="w-8 shrink-0" aria-hidden>
                    {firstOfGroup ? sender ? <Avatar name={sender.name} tone={sender.tone} src={sender.avatar} size="xs" /> : <Avatar name="?" size="xs" /> : null}
                  </span>
                ) : null}
                <div className={cn("flex max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "rounded-3xl border text-base text-ink",
                      m.voice ? "px-2 py-1.5" : "whitespace-pre-wrap break-words px-4 py-2",
                      mine ? "border-orange-100 bg-orange-100" : "border-line bg-white",
                      mine && joinPrev && "rounded-tr-md",
                      mine && joinNext && "rounded-br-md",
                      !mine && joinPrev && "rounded-tl-md",
                      !mine && joinNext && "rounded-bl-md",
                    )}
                  >
                    {m.voice ? <VoiceMessage id={m.id} voice={m.voice} mine={mine} /> : m.text}
                  </div>
                  {!joinNext ? <span className="mt-0.5 px-1 text-xs text-ink-muted">{clock(m.at)}</span> : null}
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} />
      </div>

      {contactKind ? (
        <div role="alert" className="sticky bottom-[76px] mx-4 mb-2 flex gap-2 rounded-2xl bg-sun-100 p-3 text-sm text-ink-soft">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
          <span>
            ดูเหมือนจะเป็น<b>{contactKind}</b> — ตกลงหรือโอนเงินนอกแอปจะไม่ได้รับการคุ้มครอง (เงินที่ระบบถือไว้/ข้อพิพาท) ส่งได้ แต่ระวังนะ
          </span>
        </div>
      ) : null}
      {gig && !task && (gig.ownerId === me?.id || !latestRequest || !pendingQuote) ? (
        <div className="sticky bottom-[76px] mx-4 mb-2 flex gap-2">
          {gig.ownerId === me?.id ? (
            <Button size="sm" className="flex-1" variant={pendingQuote ? "secondary" : "primary"} onClick={() => setQuoteForm(true)}>
              {pendingQuote ? "ส่งใบเสนอราคาใหม่" : "ส่งใบเสนอราคา"}
            </Button>
          ) : (
            <>
              {latestRequest ? null : (
                <Button size="sm" className="flex-1" onClick={() => setRequestForm(true)}>
                  ขอใบเสนอราคา
                </Button>
              )}
              {pendingQuote ? null : (
                <Button
                  size="sm"
                  variant="secondary"
                  className="flex-1 border-dashed"
                  loading={demoQuote.pending}
                  onClick={() => void demoQuote.mutate(thread.id)}
                >
                  DEMO: ฟรีแลนซ์ส่งใบเสนอราคา
                </Button>
              )}
            </>
          )}
        </div>
      ) : null}
      <form onSubmit={submit} className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-white px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        {recorder.state === "recording" ? (
          <>
            <IconButton type="button" aria-label="ยกเลิกข้อความเสียง" variant="secondary" icon={<Trash2 />} onClick={recorder.cancel} />
            <div role="status" className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-red-100 px-4">
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-red-600" />
              <span className="font-bold tabular-nums text-red-700">{voiceLength(recorder.elapsed)}</span>
              <span className="truncate text-sm text-ink-soft">กำลังอัดเสียง… สูงสุด 1 นาที</span>
            </div>
            <IconButton type="button" aria-label="ส่งข้อความเสียง" variant="primary" icon={<SendHorizontal />} onClick={recorder.stop} />
          </>
        ) : (
          <>
            <IconButton
              type="button"
              aria-label="อัดข้อความเสียง"
              variant="secondary"
              icon={<Mic />}
              loading={recorder.state === "starting" || sendVoice.pending}
              onClick={() => void recorder.start()}
            />
            <label htmlFor="chat-input" className="sr-only">
              พิมพ์ข้อความ
            </label>
            <input
              ref={inputRef}
              id="chat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="พิมพ์ข้อความ…"
              autoComplete="off"
              maxLength={500}
              className="h-12 min-w-0 flex-1 rounded-full border border-line-strong bg-white px-4 text-base outline-none focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-orange-500/30"
            />
            <IconButton type="submit" aria-label="ส่ง" variant="primary" icon={<SendHorizontal />} disabled={!text.trim()} />
          </>
        )}
      </form>

      <Sheet open={callOpen} onOpenChange={setCallOpen}>
        <SheetContent>
          <div className="flex flex-col items-center gap-2 pb-4 pt-1 text-center">
            {other ? <Avatar name={other.name} tone={other.tone} src={other.avatar} verified={other.verified} size="lg" /> : null}
            <SheetTitle>{callable ? `โทรหา ${name}` : "ยังโทรในห้องนี้ไม่ได้"}</SheetTitle>
            <SheetDescription>{callable ? phone ?? "ไม่มีเบอร์ในระบบ" : callBlockedReason}</SheetDescription>
          </div>
          {callable ? (
            <div className="flex flex-col gap-3 pb-2">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  setCallOpen(false);
                  toast("DEMO: ยังไม่โทรจริง — ระบบจริงจะโทรผ่านเบอร์กลาง ไม่เปิดเผยเบอร์ส่วนตัว", "info", 3800);
                }}
              >
                <Phone aria-hidden />
                โทรออก (DEMO)
              </Button>
              <p className="text-center text-xs text-ink-muted">โทรคุยเฉพาะเรื่องงานนี้ · ห้ามขอรหัสผ่านหรือนัดนอกจุดนัดรับ</p>
            </div>
          ) : (
            <Button
              size="lg"
              variant="secondary"
              className="mb-2 w-full"
              onClick={() => {
                setCallOpen(false);
                inputRef.current?.focus();
              }}
            >
              คุยในแชทแทน
            </Button>
          )}
        </SheetContent>
      </Sheet>

      <Sheet open={membersOpen} onOpenChange={setMembersOpen}>
        <SheetContent>
          <div className="flex flex-col gap-3 px-1 pb-2">
            <SheetTitle>สมาชิกในห้อง ({thread.participantIds.length} คน)</SheetTitle>
            <SheetDescription>{thread.activityId ? `กลุ่มของกิจกรรม “${activity?.title ?? thread.title}”` : "คนที่อยู่ในห้องนี้"} · ตั้งชื่อเล่นให้เพื่อนได้ เห็นเฉพาะคุณ</SheetDescription>
            <ul className="flex flex-col gap-1.5" aria-label="รายชื่อสมาชิก">
              {thread.participantIds.map((pid) => {
                const u = users?.find((x) => x.id === pid);
                const mine = pid === me?.id;
                const nick = session?.nicknames[pid];
                return (
                  <li key={pid}>
                    {nickEdit === pid ? (
                      <form
                        className="flex items-center gap-2 rounded-xl bg-cream-deep/60 p-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!(await rename.mutate(pid, nickDraft)).ok) return;
                          toast(nickDraft.trim() ? `ตั้งชื่อเล่น “${nickDraft.trim()}” แล้ว · เห็นเฉพาะคุณ` : "ลบชื่อเล่นแล้ว", "success");
                          setNickEdit(null);
                        }}
                      >
                        <Input aria-label={`ชื่อเล่นของ ${u?.name ?? "สมาชิก"}`} value={nickDraft} onChange={(e) => setNickDraft(e.target.value)} maxLength={20} autoFocus autoComplete="off" placeholder={u?.name} className="h-10" />
                        <Button type="submit" size="sm" loading={rename.pending}>บันทึก</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setNickEdit(null)}>ยกเลิก</Button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-1 rounded-xl hover:bg-ink/[0.03]">
                        <Link href={mine ? "/profile" : `/users/${pid}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                          <Avatar name={u?.name ?? "สมาชิก"} tone={u?.tone} src={u?.avatar} verified={u?.verified} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-ink">{nick || u?.name || "สมาชิก"}</span>
                            {nick ? <span className="block truncate text-xs text-ink-muted">ชื่อจริง {u?.name}</span> : null}
                          </span>
                          {activity && pid === activity.hostId ? <Badge size="sm" tone="orange">ผู้ชวน</Badge> : null}
                          {mine ? <Badge size="sm" tone="grass">คุณ</Badge> : null}
                        </Link>
                        {mine ? null : (
                          <IconButton
                            aria-label={`ตั้งชื่อเล่นให้ ${u?.name ?? "สมาชิก"}`}
                            size="icon-sm"
                            variant="ghost"
                            icon={<PencilLine />}
                            onClick={() => {
                              setNickDraft(nick ?? "");
                              setNickEdit(pid);
                            }}
                          />
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            {activity ? (
              <Button asChild variant="secondary">
                <Link href={`/activities/${activity.id}`}>ดูรายละเอียดกิจกรรม</Link>
              </Button>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <ChatOptionsSheet thread={thread} other={other} nickname={nickname} open={menuOpen} onOpenChange={setMenuOpen} onSafety={() => setSafetyOpen(true)} onMembers={thread.group ? () => setMembersOpen(true) : undefined} />

      <Sheet open={Boolean(confirm)} onOpenChange={(v) => !v && setConfirm(null)}>
        <SheetContent>
          {confirm ? (
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <SheetTitle>ยอมรับข้อเสนอ {baht(confirm.price)}?</SheetTitle>
                <SheetDescription>คนรับงานคนนี้รับผิดชอบงานแล้ว ข้อเสนออื่นปิดอัตโนมัติ · ชำระ (DEMO) แล้วระบบถือเงินไว้จนคุณกด “ได้รับของแล้ว”</SheetDescription>
              </div>
              <DemoBanner />
              <Button
                size="lg"
                loading={accept.pending}
                onClick={async () => {
                  const res = await accept.mutate(confirm.id);
                  setConfirm(null);
                  if (res.ok) router.push(`/checkout?task=${res.value.id}`);
                }}
              >
                ยืนยัน ไปชำระเงิน
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
      <Sheet open={Boolean(quoteConfirm)} onOpenChange={(v) => !v && setQuoteConfirm(null)}>
        <SheetContent>
          {quoteConfirm ? (
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <SheetTitle>ยอมรับใบเสนอราคา {baht(quoteConfirm.price)}?</SheetTitle>
                <SheetDescription>
                  ชำระ (DEMO) แล้วระบบถือเงินไว้ ฟรีแลนซ์ได้รับเมื่อคุณกด “อนุมัติงาน” · ส่งงานใน {quoteConfirm.days} วัน
                  {" · ขอแก้ได้ไม่จำกัด"}
                </SheetDescription>
              </div>
              <DemoBanner />
              <Button
                size="lg"
                loading={acceptQuote.pending}
                onClick={async () => {
                  const res = await acceptQuote.mutate(quoteConfirm.id);
                  setQuoteConfirm(null);
                  if (res.ok) router.push(`/checkout?task=${res.value.id}`);
                }}
              >
                ยืนยัน ไปชำระเงิน
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
      {gig && gig.ownerId === me?.id ? (
        <QuoteFormSheet
          key={latestRequest?.id ?? "no-request"}
          threadId={thread.id}
          defaultTitle={gig.title}
          minPrice={gig.minPrice}
          request={latestRequest}
          mode={gig.mode}
          area={gig.area}
          open={quoteForm}
          onOpenChange={setQuoteForm}
        />
      ) : null}
      {gig && gig.ownerId !== me?.id ? (
        <QuoteRequestSheet gig={gig} open={requestForm} onOpenChange={setRequestForm} />
      ) : null}
      {editOffer && req ? <OfferFormSheet request={req} previous={editOffer} open onOpenChange={(v) => !v && setEditOffer(null)} stayInChat /> : null}
      <Sheet open={safetyOpen} onOpenChange={setSafetyOpen}>
        <SheetContent>
          <SheetTitle>ความปลอดภัย</SheetTitle>
          <SheetDescription>ห้ามขอรหัสผ่าน ห้ามนัดนอกจุดนัดรับ ถ้าไม่สบายใจ แจ้งเราได้ทันที</SheetDescription>
          <div className="py-4">
            <SafetyActions
              taskId={thread.taskId}
              userId={other?.id}
              userName={other?.name}
              onBlock={async () => {
                if (!other) return;
                if ((await block.mutate(other.id)).ok) {
                  toast(`บล็อก${other.name}แล้ว`, "success");
                  router.replace("/chat");
                }
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
