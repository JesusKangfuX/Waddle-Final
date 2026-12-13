"use client";

import Link from "next/link";
import { notificationsForMode } from "@/lib/notification-mode";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ImagePlus,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Clock3,
  Eye,
  FlaskConical,
  Laptop,
  MapPin,
  Megaphone,
  MessageCircle,
  PackageCheck,
  PencilLine,
  Plus,
  Trash2,
  Wallet,
  ArrowDownToLine,
} from "lucide-react";
import { data, useMutation, useQuery, type ChatThread, type Gig, type JobPost, type PortfolioItem, type SkillCategory, type Task, type Tone, type WorkMode } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { TONE_SOFT_BG, effectiveFee } from "@/lib/services";
import { CUSTOM_TYPE_MAX, PORTFOLIO_MAX, FREELANCE_RULE, ONSITE_RULE, jobPriceShort, parseTags, SKILL_CATEGORIES, SKILL_EMOJI, skillOf, TAG_LIMIT, WORK_MODE } from "@/lib/skills";
import { taskEmoji } from "@/lib/campus";
import { ArtGlyph, ArtTile, useTaskEmoji } from "@/components/ui/task-art";
import { toast } from "@/lib/toast";
import { MyGoose } from "@/components/goose/my-goose";
import { ArtIcon } from "@/components/ui/art-icon";
import { WaddleLogo } from "@/components/ui/logo";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { AddRow } from "@/components/ui/add-row";
import { BahtInput } from "@/components/ui/baht-input";
import { useAvailability } from "@/features/provider/availability";
import { StickyAction } from "@/components/ui/mobile-frame";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TaskCard } from "@/components/ui/task-card";
import { PartTabs } from "@/features/tasks/tasks-screen";
import { fileToImage } from "@/components/ui/poster-picker";
import { ResetDemoButton } from "@/components/ui/reset-demo";
import { TopBar } from "@/components/ui/top-bar";
import { GigCover, SkillIcon, SkillTag, WorkModeTag } from "@/features/freelance/freelance-bits";
import { useWorkMoney } from "@/features/provider/work-wallet";
import { cn } from "@/lib/utils";

/* ================================================================== */
/* ขั้นถัดไปของงานที่ฉันรับ (ฟรีแลนซ์ / งานในมอ / ออเดอร์ร้าน)               */
/* ================================================================== */

type Step = { text: string; mine: boolean };
type OutgoingOffer = Awaited<ReturnType<typeof data.listMyOutgoing>>[number];

/** บอกว่างานนี้ "ต้องทำอะไรต่อ" และเป็นตาเราหรือรออีกฝ่าย · shop = ออเดอร์ร้านของฉันเอง (ฉันเป็นผู้ขาย) */
export function nextStepFor(t: Task, shop = false): Step | null {
  const f = t.kind === "freelance";
  const client = f || shop ? "ลูกค้า" : "คนฝาก";
  switch (t.status) {
    case "awaiting_payment":
      return { text: `รอ${client}จ่ายเงินให้ระบบถือไว้`, mine: false };
    case "paid":
      return { text: shop ? "ลูกค้าจ่ายแล้ว · เตรียมของ" : `${client}จ่ายแล้ว · กดเริ่มงาน`, mine: true };
    case "in_progress":
      if (f) {
        const revised = (t.freelance?.revisionNotes.length ?? 0) >= (t.freelance?.deliveries.length ?? 0) && (t.freelance?.revisionNotes.length ?? 0) > 0;
        return { text: revised ? "ลูกค้าขอแก้ · ส่งงานรอบใหม่" : `ส่งงานภายใน ${t.freelance?.days ?? "-"} วัน`, mine: true };
      }
      return { text: shop ? "นัดลูกค้ารับ แล้วกด “ส่งของแล้ว”" : "ทำงานแล้วกด “ส่งของแล้ว”", mine: true };
    case "delivered":
      return { text: f ? "รอลูกค้าอนุมัติงาน" : `รอ${client}กดได้รับของ`, mine: false };
    case "disputed":
      return { text: "แอดมินกำลังตรวจเรื่องที่แจ้ง", mine: false };
    default:
      return null;
  }
}

/** เงินที่ฉันได้จากงานนี้: ฟรีแลนซ์/ออเดอร์ร้าน = ยอดเต็ม · งานหิ้ว/ส่งของตลาด = ค่าหิ้ว */
const earnOf = (t: Task, shop = false): number => (t.kind === "freelance" || shop ? t.total : t.fee);

/** ออเดอร์ของร้านฉัน (ฉันเป็นผู้ขาย ไม่ใช่งานหิ้ว) */
function useShopOrderCheck() {
  const { data: shop } = useQuery("my-shop", () => data.getMyShop());
  return (t: Task) => Boolean(shop && t.storeId === shop.id);
}

/* ================================================================== */
/* N1 หน้าหลักโหมดรับงาน: ต้องทำอะไรต่อ → บริการของฉัน → ลูกค้าโพสต์หา → งานในมอ */
/* ================================================================== */

export function ProviderHomeScreen() {
  const router = useRouter();
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  // โหมดจ้าง/ฝากงานอยู่ → หน้าแรกโหมดรับงานไม่ควรเปิด (กดย้อนกลับหลังเปลี่ยนโหมด)
  useEffect(() => {
    if (session?.loggedIn && session.role !== "ant") router.replace("/");
  }, [session, router]);
  const { data: jobs } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const { data: leads } = useQuery("job-board", () => data.listJobBoard());
  const { data: open } = useQuery("open-jobs", () => data.listOpenJobs());
  const { data: notes } = useQuery("notifications", () => data.listNotifications());
  const { data: outgoing } = useQuery("my-outgoing", () => data.listMyOutgoing());
  const avail = useAvailability();
  const isShopOrder = useShopOrderCheck();
  const inquiry = useMutation(data.demoCustomerInquiry);
  const money = useWorkMoney();
  const unreadNotes = notificationsForMode(notes, "ant")?.filter((n) => !n.read).length ?? 0;
  const gigs = avail.gigs;

  const myGigIds = new Set(gigs.map((g) => g.id));
  const inquiries = (threads ?? []).filter((t) => t.gigId && myGigIds.has(t.gigId) && !t.taskId);
  // ลูกค้าทักมาแล้วยังไม่ได้ตอบ (ข้อความล่าสุดเป็นของลูกค้า) หรือยังไม่ได้อ่าน
  const needReply = inquiries.filter((t) => t.awaitingReply || t.unread > 0);
  // โหมดรับงาน = งานรับหิ้ว + งานฟรีแลนซ์เท่านั้น (ออเดอร์ร้านอยู่ในโหมดร้านค้า)
  const work = (jobs ?? []).filter((t) => !isShopOrder(t));
  const active = work.filter((t) => nextStepFor(t));
  const todo = active.filter((t) => nextStepFor(t)?.mine);
  const waiting = active.filter((t) => !nextStepFor(t)?.mine);
  const waitingCount = waiting.length + (outgoing?.length ?? 0);
  const sentJobs = new Set((outgoing ?? []).flatMap((o) => (o.kind === "proposal" && o.jobId ? [o.jobId] : [])));
  const bidJobs = new Set((outgoing ?? []).flatMap((o) => (o.kind === "bid" && o.jobId ? [o.jobId] : [])));
  const liveGigs = gigs.filter((g) => g.status !== "paused");
  const recos = recommendJobs(liveGigs, leads ?? [], open ?? [], sentJobs, bidJobs);
  const emojiOf = useTaskEmoji();
  const done = work.filter((t) => t.status === "released").length;

  return (
    <div className="flex flex-col gap-4 pb-4">
      <div className="flex items-center gap-2 px-4 pt-4">
        <WaddleLogo />
        <span className="rounded-full bg-grass-100 px-2.5 py-1 text-xs font-semibold text-grass-700">โหมดรับงาน</span>
        <span className="flex-1" />
        <Link
          href="/notifications"
          aria-label={`แจ้งเตือน${unreadNotes ? ` ${unreadNotes} รายการใหม่` : ""}`}
          className="press relative grid size-11 shrink-0 place-items-center rounded-2xl bg-white text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <Bell className="size-5" aria-hidden />
          {unreadNotes ? <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-red-600 ring-2 ring-white" /> : null}
        </Link>
        <Link href="/profile" aria-label="โปรไฟล์ของฉัน" className="press shrink-0 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          {me ? <Avatar name={me.name} tone={me.tone} src={me.avatar} verified={me.verified} /> : <span className="block size-12 rounded-full bg-cream-deep" />}
        </Link>
      </div>

      <header className="flex items-center gap-3 px-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-muted">{`สวัสดี ${me?.name ?? "…"}`}</p>
          <h1 className="text-[24px] font-semibold leading-tight text-ink">วันนี้รับงานอะไรดี</h1>
        </div>
        <MyGoose track="ant" state="wave" size={56} />
      </header>

      {/* 2) เงิน — ถอนได้ · ระบบถือไว้ · งานสำเร็จ */}
      <Link
        href="/ant/wallet"
        aria-label="รายได้ของฉัน — ถอนเงิน"
        className="press mx-4 flex items-center gap-3 rounded-2xl bg-white px-3.5 py-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-600">
          <Wallet className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] leading-tight text-ink-muted">ถอนได้ตอนนี้</span>
          {/* ระหว่างโหลดอย่าโชว์ ฿0 / 0 งาน (ดูเหมือนไม่มีรายได้จริง) */}
          {money.loading || !jobs ? (
            <>
              <span aria-hidden className="my-0.5 block h-5 w-20 animate-shimmer rounded-md bg-cream-deep" />
              <span aria-hidden className="mt-1 block h-3 w-36 animate-shimmer rounded-md bg-cream-deep" />
            </>
          ) : (
            <>
              <span className="block text-base font-semibold leading-tight text-ink">{baht(money.available)}</span>
              <span className="block truncate text-xs text-ink-muted">{`ระบบถือไว้ ${baht(money.sum.held)} · สำเร็จ ${done} งาน`}</span>
            </>
          )}
        </span>
        <span className={cn(buttonVariants({ size: "sm" }), "h-9 shrink-0 px-3.5")}>
          <ArrowDownToLine aria-hidden /> ถอนเงิน
        </span>
      </Link>

      {/* 4) หางาน — แยก 2 ประเภทชัดเจน */}
      <section aria-labelledby="find-work" className="mx-4 flex flex-col gap-2">
        <h2 id="find-work" className="px-1 font-semibold text-ink">
          หางาน
        </h2>
        <div className="grid grid-cols-2 gap-2.5">
          <FindCard href="/freelance/jobs?tab=campus" emoji="🛵" title="รับหิ้วในมอ" hint="ซื้อของ ส่งของ ปริ้น ต่อคิว" count={open?.length} unit="งานรอคนรับ" />
          <FindCard href="/freelance/jobs" emoji="📋" title="งานฟรีแลนซ์" hint="ลูกค้าโพสต์หาคนทำ" count={leads?.length} unit="โพสต์" />
        </div>
      </section>

      {/* 3) ต้องทำตอนนี้ — เรื่องที่รอคุณ ขึ้นก่อนเสมอ พร้อมปุ่มทำขั้นถัดไป */}
      <section aria-labelledby="todo-now" className="mx-4 flex flex-col gap-2 rounded-[22px] bg-orange-50 p-3">
        <h2 id="todo-now" className="px-1 pt-0.5 font-semibold text-orange-700">
          {jobs && threads ? `ต้องทำตอนนี้ (${todo.length + needReply.length})` : "ต้องทำตอนนี้"}
        </h2>
        {!jobs || !threads ? (
          <ListSkeleton rows={1} />
        ) : todo.length + needReply.length === 0 ? (
          <p className="px-1 pb-1 text-sm text-ink-soft">ไม่มีงานค้าง · ลูกค้าจ่ายเงินหรือทักมาแล้วจะขึ้นที่นี่</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {needReply.map((th) => (
              <TodoRow key={th.id} href={`/chat/${th.id}`} emoji="💬" title={`ลูกค้าทักถาม: ${th.title}`} hint="ตอบ แล้วส่งใบเสนอราคาในแชท" unread={th.unread} action="ตอบ" />
            ))}
            {todo.map((t) => (
              <TodoRow
                key={t.id}
                href={`/ant/jobs/${t.id}`}
                emoji={emojiOf(t)}
                title={t.title}
                hint={`${t.kind === "freelance" ? "ฟรีแลนซ์" : "รับหิ้ว"} · ${nextStepFor(t)?.text ?? ""}`}
                amount={earnOf(t)}
                action={runnerAction(t) ?? undefined}
              />
            ))}
          </ul>
        )}
        {waitingCount ? (
          <Link href="/ant/jobs" className="flex items-center justify-between px-1 pt-1 text-sm text-ink-soft">
            <span>{`รออีกฝ่ายตอบ ${waitingCount} รายการ`}</span>
            <span className="font-semibold text-orange-700">ดูงานที่รับ ›</span>
          </Link>
        ) : null}
      </section>

      {/* 5) งานที่อาจเหมาะกับคุณ */}
      <section aria-labelledby="for-you" className="mx-4 flex flex-col rounded-[22px] bg-white shadow-soft">
        <h2 id="for-you" className="px-4 pb-1 pt-3.5 font-semibold text-ink">
          งานที่อาจเหมาะกับคุณ
        </h2>
        {!leads || !open ? (
          <div className="px-3 pb-3">
            <ListSkeleton rows={2} />
          </div>
        ) : recos.length ? (
          <ul className="flex flex-col divide-y divide-line px-1 pb-1.5">
            {recos.map((r) => (
              <li key={r.key}>
                <RecoRow reco={r} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 pb-4 text-sm text-ink-muted">{liveGigs.length ? "ตอนนี้ยังไม่มีงานที่ตรงกับคุณ · ลองดูบอร์ดงาน" : "เปิดบริการฟรีแลนซ์แล้วระบบจะแนะนำโพสต์ที่ตรงกับคุณ"}</p>
        )}
      </section>

      {/* 6) เครื่องมือของฉัน */}
      <nav aria-label="เครื่องมือของฉัน" className="mx-4 grid grid-cols-3 gap-2">
        <ToolLink href="/ant/services" icon={BriefcaseBusiness} label="บริการของฉัน" sub={!avail.ready ? "…" : avail.total ? `${avail.total} บริการ` : "ยังไม่มี"} />
        <ToolLink href="/ant/jobs?part=offers" icon={Megaphone} label="ข้อเสนอที่ส่ง" sub={outgoing ? `${outgoing.length} รอตอบ` : "…"} />
        <ToolLink href="/chat" icon={MessageCircle} label="แชทลูกค้า" sub={inquiries.length ? `${inquiries.length} คนทักมา` : "ทั้งหมด"} />
      </nav>

      {gigs.length ? (
        <div className="mx-4 flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
            <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม (บัญชีเดียวเล่นได้ทั้งสองฝั่ง)
          </p>
          <Button
            variant="sky"
            size="sm"
            loading={inquiry.pending}
            onClick={async () => {
              const g = gigs.find((x) => x.status !== "paused") ?? gigs[0];
              const res = await inquiry.mutate(g.id);
              if (res.ok) router.push(`/chat/${res.value}`);
            }}
          >
            จำลอง: ลูกค้าทักมาถามบริการของฉัน
          </Button>
        </div>
      ) : null}
      <ResetDemoButton />
    </div>
  );
}

/** การ์ดหางาน — สไตล์เดียวกับการ์ดบริการหน้าแรก: ชื่อซ้ายบน · คำอธิบาย · ไอคอนใหญ่เกยมุมขวาล่าง · ป้ายจำนวนงาน */
function FindCard({ href, emoji, title, hint, count, unit }: { href: string; emoji: string; title: string; hint: string; count?: number; unit: string }) {
  return (
    <Link
      href={href}
      className="press relative flex min-h-[124px] flex-col justify-between gap-2 overflow-hidden rounded-[22px] bg-white p-3.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      <span className="relative z-10 flex flex-col gap-0.5">
        <span className="text-[17px] font-semibold leading-tight tracking-tight text-ink">{title}</span>
        <span className="block max-w-[64%] text-xs leading-snug text-ink-muted">{hint}</span>
      </span>
      <span className="relative z-10 w-fit rounded-md bg-orange-50 px-1.5 py-0.5 text-[11px] font-semibold text-orange-700">{count === undefined ? "…" : `${count} ${unit}`}</span>
      <ArtIcon emoji={emoji} className="absolute -bottom-2 -right-2 size-[60px] opacity-95" />
    </Link>
  );
}

function ToolLink({ href, icon: Icon, label, sub }: { href: string; icon: typeof Wallet; label: string; sub: string }) {
  return (
    <Link href={href} className="press flex flex-col items-center gap-1 rounded-2xl bg-white px-1 py-3 text-center shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <Icon className="size-5 text-orange-600" aria-hidden />
      <span className="text-xs font-semibold leading-tight text-ink">{label}</span>
      <span className="text-[11px] text-ink-muted">{sub}</span>
    </Link>
  );
}

/* ---------- งานที่อาจเหมาะกับคุณ ---------- */

type Reco = { key: string; href: string; kind: "freelance" | "campus"; title: string; price: string; reason: string; emoji: string; at: string; done?: string; score: number };

/**
 * แนะนำงาน (D-056): โพสต์หาฟรีแลนซ์ที่หมวดตรงกับบริการที่เปิด (+ คำค้นของบริการอยู่ในโพสต์) ขึ้นก่อน
 * + งานในมอค่าหิ้วสูงสุด 1 งาน · ส่งข้อเสนอไปแล้วยังแสดง แต่ลำดับต่ำลง · ไม่มีบริการ = โพสต์ใหม่ล่าสุด
 */
function recommendJobs(gigs: Gig[], posts: JobPost[], open: Task[], sentJobs: Set<string>, bidJobs: Set<string>): Reco[] {
  const cats = new Set(gigs.map((g) => g.category));
  const tags = [...new Set(gigs.flatMap((g) => g.tags ?? []))].filter((t) => t.length > 1);
  const fresh = (iso: string) => Math.max(0, 3 - (Date.now() - new Date(iso).getTime()) / 36e5 / 8);
  const freelance = posts
    .filter((p) => !sentJobs.has(p.id))
    .map((p): Reco => {
      const gig = gigs.find((g) => g.category === p.category);
      const text = `${p.title} ${p.detail}`.toLowerCase();
      const tag = tags.find((t) => text.includes(t.toLowerCase()));
      const sent = sentJobs.has(p.id);
      return {
        key: `post:${p.id}`,
        href: `/freelance/jobs/${p.id}`,
        kind: "freelance",
        title: p.title,
        price: p.fixedPrice ? baht(p.fixedPrice) : jobPriceShort(p),
        reason: gig ? "ตรงกับบริการของคุณ" : tag ? `มีคำว่า “${tag}”` : "โพสต์ใหม่",
        emoji: SKILL_EMOJI[p.category],
        at: p.createdAt,
        done: sent ? "ส่งข้อเสนอแล้ว" : undefined,
        score: (gig ? 10 : 0) + (tag ? 4 : 0) + fresh(p.createdAt) - (sent ? 20 : 0),
      };
    })
    .sort((a, b) => b.score - a.score);
  // มีบริการ = เฉพาะโพสต์ที่ตรงจริง (หมวด/คำค้น) ไม่แนะนำงานที่ไม่ตรง · ยังไม่มีบริการ = โพสต์ใหม่ล่าสุดแทน
  const matched = freelance.filter((r) => r.reason !== "โพสต์ใหม่");
  const freelancePicks = (gigs.length ? matched : freelance).slice(0, 2);
  const top = [...open].filter((t) => !bidJobs.has(t.id)).sort((a, b) => effectiveFee(b) - effectiveFee(a))[0];
  const campus: Reco[] = top
    ? [
        {
          key: `task:${top.id}`,
          href: `/ant/jobs/${top.id}`,
          kind: "campus",
          title: top.title,
          price: top.openPrice ? `เสนอราคา ~${baht(top.suggestedFee ?? 0)}` : `ค่าหิ้ว ${baht(top.fee)}`,
          reason: cats.size ? "ค่าหิ้วสูงสุดตอนนี้ · ทำระหว่างวันได้" : "ค่าหิ้วสูงสุดตอนนี้",
          emoji: taskEmoji(top),
          at: top.createdAt,
          done: bidJobs.has(top.id) ? "เสนอค่าหิ้วแล้ว" : undefined,
          score: 0,
        },
      ]
    : [];
  return [...freelancePicks, ...campus];
}

/** แถวงานแนะนำแบบสั้น (D-095): ไอคอน · ชื่องาน · ประเภท + เหตุผล · ราคา */
function RecoRow({ reco: r }: { reco: Reco }) {
  return (
    <Link href={r.href} className="press flex items-center gap-3 rounded-2xl px-3 py-2.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <ArtTile emoji={r.emoji} className="size-11 rounded-xl" artClassName="size-8" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{r.title}</span>
        <span className="flex items-center gap-1 text-xs">
          <span className={cn("shrink-0 font-semibold", r.kind === "freelance" ? "text-sky-700" : "text-orange-700")}>{r.kind === "freelance" ? "ฟรีแลนซ์" : "งานในมอ"}</span>
          <span className={cn("truncate", r.done ? "font-medium text-grass-700" : "text-ink-muted")}>· {r.done ?? r.reason}</span>
        </span>
      </span>
      <span className="shrink-0 text-right text-sm font-bold text-ink">{r.price}</span>
    </Link>
  );
}

function TodoRow({ href, emoji, title, hint, amount, unread, action }: { href: string; emoji: string; title: string; hint: string; amount?: number; unread?: number; action?: string }) {
  return (
    <li>
      <Link href={href} className="press flex items-center gap-3 rounded-2xl bg-white px-3 py-2.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
        <ArtTile emoji={emoji} className="size-9 rounded-xl" artClassName="size-7" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-ink">{title}</span>
          <span className="block truncate text-xs font-medium text-orange-700">{hint}</span>
        </span>
        {unread ? (
          <Badge tone="red" size="sm">
            {unread} ใหม่
          </Badge>
        ) : null}
        {amount ? <span className="shrink-0 text-sm font-bold text-ink">{baht(amount)}</span> : null}
        {action ? (
          <span className="shrink-0 rounded-full bg-orange-500 px-3 py-1.5 text-xs font-bold text-white">{action}</span>
        ) : (
          <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
        )}
      </Link>
    </li>
  );
}

/**
 * การ์ดโพสต์หาฟรีแลนซ์ (ฝั่งคนรับงาน) · sent = ฉันส่งข้อเสนอ/กดรับงานนี้แล้ว (รอผู้จ้างตอบ)
 * มีโปรไฟล์คนโพสต์ (แตะดูโปรไฟล์ได้) · canTake = ฉันรับงานได้ (นักศึกษา มจธ. ที่ยืนยันแล้ว)
 * โพสต์ตั้งราคาเดียว → ปุ่ม “ขอรับงาน” (D-065 → D-093: เป็นคำขอ ผู้จ้างเลือกคน) · โพสต์ให้เสนอราคา → ปุ่ม “เสนอราคา” เฉพาะ canPropose (โหมดรับงาน)
 */
export function LeadCard({ post, sent = false, canTake = false, canPropose = canTake }: { post: JobPost; sent?: boolean; canTake?: boolean; canPropose?: boolean }) {
  const { data: users } = useQuery("users", () => data.listUsers());
  const who = users?.find((u) => u.id === post.requesterId);
  const quick = Boolean(post.fixedPrice);
  return (
    <div className="flex flex-col rounded-[22px] bg-white shadow-soft">
      <Link href={`/freelance/jobs/${post.id}`} className="press flex flex-col gap-2 rounded-t-[22px] p-3.5 pb-2.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
        <span className="flex flex-wrap items-center gap-1.5">
          <SkillTag gig={post} />
          <WorkModeTag mode={post.mode} />
          {sent ? (
            <Badge tone="grass" size="sm">
              <Check aria-hidden /> {post.fixedPrice ? "ขอรับงานแล้ว" : "ส่งข้อเสนอแล้ว"}
            </Badge>
          ) : null}
          {post.editedAt ? (
            <Badge tone="sun" size="sm">
              แก้ไขแล้ว
            </Badge>
          ) : null}
          <span className="ml-auto text-xs text-ink-muted">{timeAgo(post.editedAt ?? post.createdAt)}</span>
        </span>
        <span className="font-semibold leading-snug text-ink">{post.title}</span>
        <span className="line-clamp-2 text-sm text-ink-soft">{post.detail}</span>
        <span className="text-sm text-ink-soft">
          <b className="text-ink">{jobPriceShort(post)}</b> · {`ต้องการภายใน ${post.dueDays} วัน`}
        </span>
      </Link>
      <div className="mx-3.5 flex items-center gap-2.5 border-t border-line py-2.5">
        <Link
          href={`/users/${post.requesterId}`}
          aria-label={who ? `ดูโปรไฟล์ ${who.name}` : "ดูโปรไฟล์คนโพสต์"}
          className="press flex min-w-0 flex-1 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <Avatar name={who?.name ?? "?"} tone={who?.tone} src={who?.avatar} verified={who?.verified} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{who?.name ?? "ผู้จ้าง"}</span>
            <span className="block truncate text-xs text-ink-muted">{who ? `${who.faculty} · ดูโปรไฟล์` : "ดูโปรไฟล์"}</span>
          </span>
        </Link>
        {!sent && post.status === "open" && (quick ? canTake : canPropose) ? (
          <Button asChild size="sm" className="shrink-0">
            <Link href={`/freelance/jobs/${post.id}${quick ? "?take=1" : ""}`}>{quick ? "ขอรับงาน" : "เสนอราคา"}</Link>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/* ================================================================== */
/* N1b บอร์ดงานลูกค้าโพสต์ (ฝั่งคนรับงาน)                                   */
/* ================================================================== */

export function LeadsScreen() {
  const { data: leads, loading } = useQuery("job-board", () => data.listJobBoard());
  const { data: outgoing } = useQuery("my-outgoing", () => data.listMyOutgoing());
  const [cat, setCat] = useState<SkillCategory | "all">("all");
  const shown = (leads ?? []).filter((p) => cat === "all" || p.category === cat);
  const sentJobs = new Set((outgoing ?? []).flatMap((o) => (o.kind === "proposal" && o.jobId ? [o.jobId] : [])));
  return (
    <>
      <TopBar title="ลูกค้าโพสต์หาฟรีแลนซ์" subtitle="ส่งข้อเสนอ → ลูกค้าเลือก → จ่ายให้ระบบถือไว้ → เริ่มงาน" backHref="/ant" />
      <div className="flex flex-col gap-3 px-4 pb-6">
        <div role="radiogroup" aria-label="หมวด" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Chip role="radio" selected={cat === "all"} onClick={() => setCat("all")}>
            ทุกหมวด
          </Chip>
          {SKILL_CATEGORIES.map((s) => (
            <Chip key={s.key} role="radio" selected={cat === s.key} onClick={() => setCat(s.key)} icon={<ArtGlyph emoji={SKILL_EMOJI[s.key]} />}>
              {s.short}
            </Chip>
          ))}
        </div>
        {loading && !leads ? (
          <ListSkeleton rows={3} />
        ) : shown.length ? (
          <ul className="flex flex-col gap-3">
            {shown.map((p) => (
              <li key={p.id}>
                <LeadCard post={p} sent={sentJobs.has(p.id)} canTake />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState goose="empty" title="ยังไม่มีโพสต์ในหมวดนี้" description="ลองหมวดอื่น หรือเปิดบริการไว้ให้ลูกค้าเจอคุณเอง" />
        )}
      </div>
    </>
  );
}

/* ================================================================== */
/* N2 งานที่รับ: ต้องทำ / รออีกฝ่าย (รวมใบเสนอราคา/ข้อเสนอที่ส่งไป) / เสร็จแล้ว */
/* ================================================================== */

/** ปุ่มทำขั้นถัดไปของงานที่ถึงตาฉัน (คู่กับ "รอคุณทำต่อ" ฝั่งผู้จ้าง) */
function runnerAction(t: Task): string | null {
  if (t.status === "paid") return "เริ่มงาน";
  if (t.status !== "in_progress") return null;
  if (t.kind !== "freelance") return "ส่งของ";
  const f = t.freelance;
  return f && f.revisionNotes.length > 0 && f.revisionNotes.length >= f.deliveries.length ? "ส่งงานใหม่" : "ส่งงาน";
}

const needsRunner = (t: Task) => t.status === "paid" || t.status === "in_progress";
const byRunnerTurn = (a: Task, b: Task) => Number(needsRunner(b)) - Number(needsRunner(a));
const isErrand = (t: Task) => t.kind !== "freelance";

type JobPart = "all" | "errand" | "freelance" | "offers";

/**
 * N2 งานที่รับ — โครงเดียวกับ "งานของฉัน" ฝั่งผู้จ้าง (กระจกกัน):
 * รอคุณทำต่อ (ปุ่มทำขั้นถัดไป) → กำลังดำเนินการ / ประวัติ / ยกเลิก → แยก รับหิ้ว · ฟรีแลนซ์ · ข้อเสนอที่ส่ง
 * โหมดรับงานไม่มีออเดอร์ร้าน (อยู่ในโหมดร้านค้า)
 */
export function ProviderJobsScreen() {
  const params = useSearchParams();
  const { data: jobs, loading } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: outgoing } = useQuery("my-outgoing", () => data.listMyOutgoing());
  const { data: users } = useQuery("users", () => data.listUsers());
  const isShopOrder = useShopOrderCheck();
  const all = (jobs ?? []).filter((t) => !isShopOrder(t));
  const offers = outgoing ?? [];
  const active = all.filter((t) => nextStepFor(t)).sort(byRunnerTurn);
  const history = all.filter((t) => t.status === "released");
  const [view, setView] = useState<"active" | "history">(params.get("view") === "history" ? "history" : "active");
  const partParam = params.get("part");
  const [picked, setPicked] = useState<JobPart | null>(null);
  const [histPicked, setHistPicked] = useState<"errand" | "freelance" | null>(null);
  const parts: { key: JobPart; label: string; n: number }[] = [
    { key: "all", label: "ทั้งหมด", n: active.length },
    { key: "errand", label: "รับหิ้ว", n: active.filter(isErrand).length },
    { key: "freelance", label: "ฟรีแลนซ์", n: active.filter((t) => !isErrand(t)).length },
    { key: "offers", label: "ข้อเสนอที่ส่ง", n: offers.length },
  ];
  const fromUrl = parts.find((x) => x.key === partParam)?.key;
  const part = picked ?? fromUrl ?? (params.get("tab") === "waiting" && offers.length ? "offers" : "all");
  const histParts = [
    { key: "errand" as const, label: "รับหิ้ว", n: history.filter(isErrand).length },
    { key: "freelance" as const, label: "ฟรีแลนซ์", n: history.filter((t) => !isErrand(t)).length },
  ];
  const histPart = histPicked ?? (partParam === "freelance" ? "freelance" : partParam === "errand" ? "errand" : (histParts.find((x) => x.n > 0)?.key ?? "errand"));
  const items =
    view === "active"
      ? active.filter((t) => part === "all" || (part === "errand" ? isErrand(t) : part === "freelance" ? !isErrand(t) : false))
      : history.filter((t) => (histPart === "errand" ? isErrand(t) : !isErrand(t)));
  const card = (t: Task) => {
    const s = nextStepFor(t);
    return (
      <TaskCard
        key={t.id}
        task={t}
        variant="ant"
        track
        href={`/ant/jobs/${t.id}`}
        footer={
          s ? (
            <p className={cn("flex items-center gap-1.5 text-sm font-semibold", s.mine ? "text-orange-700" : "text-ink-muted")}>
              {s.mine ? <PackageCheck className="size-4 shrink-0" aria-hidden /> : <Clock3 className="size-4 shrink-0" aria-hidden />}
              {s.mine ? (
                <span>
                  <span>ตาคุณ</span>
                  {" · "}
                  <span>{s.text}</span>
                </span>
              ) : (
                s.text
              )}
            </p>
          ) : t.status === "released" ? (
            <p className="text-sm font-semibold text-grass-700">{`ได้รับเงินแล้ว ${baht(earnOf(t))}`}</p>
          ) : undefined
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-5 px-4 pb-4">
      <header className="pt-5">
        <h1 className="text-2xl font-semibold leading-tight text-ink">งานที่รับ</h1>
        <p className="mt-0.5 text-sm text-ink-muted">งานรับหิ้วและงานฟรีแลนซ์ที่คุณรับไว้ · กดเพื่อทำขั้นถัดไป</p>
      </header>

      <div role="radiogroup" aria-label="แสดงงาน" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {(
          [
            ["active", "กำลังดำเนินการ", active.length],
            ["history", "ประวัติ", history.length],
          ] as const
        ).map(([k, label, n]) => (
          <Chip key={k} role="radio" className="h-10 shrink-0 whitespace-nowrap px-3.5 text-[13px]" selected={view === k} onClick={() => setView(k)}>
            {n ? `${label} (${n})` : label}
          </Chip>
        ))}
      </div>

      {view === "active" ? <PartTabs label="ประเภทงานที่รับ" parts={parts} value={part} onChange={setPicked} /> : null}
      {view === "history" ? <PartTabs label="ประเภทประวัติงาน" parts={histParts} value={histPart} onChange={setHistPicked} /> : null}

      {view === "active" && part === "offers" ? (
        <section aria-labelledby="sent-offers" className="flex flex-col gap-2">
          <h2 id="sent-offers" className="text-sm font-semibold text-ink-muted">
            ใบเสนอราคา/ข้อเสนอที่ส่งไป · รอลูกค้าตอบ
          </h2>
          {offers.length ? (
            <ul className="flex flex-col gap-2">
              {offers.map((o) => (
                <li key={`${o.kind}-${o.id}`}>
                  <OfferRow offer={o} customer={users?.find((u) => u.id === o.customerId)?.name} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState goose="empty" title="ยังไม่มีข้อเสนอที่รอตอบ" description="ส่งข้อเสนอให้โพสต์หาฟรีแลนซ์ หรือเสนอค่าหิ้วงานในมอได้ที่หน้าหลัก" />
          )}
        </section>
      ) : (
        <section aria-labelledby="runner-list" className="flex flex-col gap-2">
          <h2 id="runner-list" className="text-sm font-semibold text-ink-muted">
            {view === "active"
              ? part === "errand"
                ? "งานรับหิ้วที่กำลังทำ"
                : part === "freelance"
                  ? "งานฟรีแลนซ์ที่กำลังทำ"
                  : "งานที่กำลังดำเนินการทั้งหมด · งานที่ถึงตาคุณขึ้นก่อน"
              : histPart === "freelance"
                ? "งานฟรีแลนซ์ที่ลูกค้าอนุมัติและได้เงินแล้ว"
                : "งานรับหิ้วที่ส่งสำเร็จและได้เงินแล้ว"}
          </h2>
          {loading && !jobs ? (
            <ListSkeleton rows={2} />
          ) : items.length ? (
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start 2xl:grid-cols-3">{items.map(card)}</div>
          ) : (
            <EmptyState
              goose="empty"
              title={view === "active" ? "ยังไม่มีงานที่กำลังทำ" : "ยังไม่มีงานที่เสร็จ"}
              description={view === "active" ? "รับงานรับหิ้วในมอ หรือส่งข้อเสนอให้โพสต์หาฟรีแลนซ์ได้ที่หน้าหลัก" : undefined}
              action={
                view === "active" ? (
                  <Button asChild>
                    <Link href="/ant">หางานที่หน้าหลัก</Link>
                  </Button>
                ) : undefined
              }
            />
          )}
        </section>
      )}
    </div>
  );
}

/** ใบเสนอราคา (ในแชท) / ข้อเสนอ (โพสต์ของลูกค้า) ที่ส่งไปแล้ว รอลูกค้าตอบ */
function OfferRow({ offer: o, customer }: { offer: OutgoingOffer; customer?: string }) {
  return (
    <Link href={o.href} className="press flex items-center gap-3 rounded-[22px] bg-white p-3.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <ArtTile emoji={o.emoji ?? "💼"} />
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-semibold text-ink-muted">
          {o.kind === "quote" ? "ใบเสนอราคา" : o.kind === "bid" ? "เสนอค่าหิ้ว · งานในมอ" : "ข้อเสนอ"}
          {customer ? ` · ${customer}` : ""} · {timeAgo(o.at)}
        </span>
        <span className="block truncate font-semibold text-ink">{o.title}</span>
        <span className="block text-sm text-ink-soft">
          <b className="text-ink">{baht(o.price)}</b> · {o.kind === "bid" ? "รอคนฝากตอบ" : `ส่งใน ${o.days} วัน · รอลูกค้าตอบ`}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/* ================================================================== */
/* N3 บริการฟรีแลนซ์ของฉัน                                                */
/* ================================================================== */

const HOW_TO_EARN = [
  "สร้างบริการ: ตั้งราคาเริ่มต้น (ขั้นต่ำที่รับงาน ไม่มีเพดาน) ใส่ผลงานให้ลูกค้าดู",
  "ลูกค้าส่งคำขอพร้อมรายละเอียด → คุณส่งใบเสนอราคาในแชท (ไม่ต่ำกว่าราคาเริ่มต้น)",
  "ลูกค้ากดรับแล้วจ่ายให้ระบบถือไว้ (ถ้าปฏิเสธ ส่งใบใหม่ได้) → คุณเริ่มงานและส่งงานในแอป",
  "ลูกค้ากดอนุมัติงาน → เงินเข้ากระเป๋าทันที (ลูกค้าขอแก้ได้ไม่จำกัด)",
];

/** บรรทัดสรุปบนการ์ดบริการ: ลูกค้าทักมากี่คน รอคุณตอบกี่คน → แตะเปิดแชท (1 ห้อง = ห้องนั้น · หลายห้อง = แชทหมวดสอบถาม) */
function InquiryLine({ threads }: { threads: ChatThread[] }) {
  if (!threads.length) return null;
  const waiting = threads.filter((t) => t.awaitingReply || t.unread > 0).length;
  return (
    <Link
      href={threads.length === 1 ? `/chat/${threads[0].id}` : "/chat?group=freelance"}
      className="press -mt-1 flex items-center gap-2 rounded-xl bg-sky-100 px-3 py-2 text-sm text-ink outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      <MessageCircle className="size-4 shrink-0 text-sky-700" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        ลูกค้าทักมา {threads.length} คน{waiting ? <b className="font-semibold text-orange-700"> · รอคุณตอบ {waiting}</b> : null}
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

export function MyServicesScreen() {
  // ไม่รอ me เรนเดอร์ก่อน (เคยเป็นลำดับ me → gigs) · getMe ซ้ำในจังหวะเดียวกันใช้คำขอเดียว
  const { data: gigs, loading } = useQuery("gigs:mine:all", async () => {
    const me = await data.getMe();
    return me.id ? data.listGigs({ ownerId: me.id, includePaused: true }) : [];
  });
  const { data: threads } = useQuery("threads", () => data.listThreads());
  const setStatus = useMutation(data.setGigStatus);
  const myGigIds = new Set((gigs ?? []).map((g) => g.id));
  const inquiries = (threads ?? []).filter((t) => t.gigId && myGigIds.has(t.gigId) && !t.taskId);

  return (
    <>
      <TopBar title="บริการของฉัน" subtitle="บริการฟรีแลนซ์ที่ลูกค้าเห็น" backHref="/ant" />
      <div className="flex flex-col gap-5 px-4 pb-6">
        {loading && !gigs ? (
          <ListSkeleton rows={2} />
        ) : gigs?.length ? (
          <ul className="flex flex-col gap-3">
            {gigs.map((g) => (
              <li key={g.id}>
                <Card className="flex flex-col gap-3 p-3">
                  <div className="flex gap-3">
                    <GigCover gig={g} className="size-16 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-semibold leading-snug text-ink">{g.title}</p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                        <WorkModeTag mode={g.mode} />
                        เริ่มต้น {baht(g.minPrice)} · จ้างแล้ว {g.ordersDone}
                      </p>
                    </div>
                  </div>
                  {/* ลูกค้าที่ทักมาเรื่องบริการนี้ (D-099 แทนรายการ "ลูกค้าทักถาม" ที่ซ้ำกับแท็บแชทและหน้าแรก) */}
                  <InquiryLine threads={inquiries.filter((t) => t.gigId === g.id)} />
                  <div className="flex items-center gap-2">
                    <label htmlFor={`gig-on-${g.id}`} className="flex flex-1 items-center gap-2 text-sm font-semibold">
                      <Switch
                        id={`gig-on-${g.id}`}
                        checked={g.status !== "paused"}
                        aria-label={`${g.status === "paused" ? "พักไว้" : "เปิดรับงาน"}: ${g.title} — แตะเพื่อ${g.status === "paused" ? "เปิดรับงาน" : "พักไว้"}`}
                        onCheckedChange={async (v) => {
                          if ((await setStatus.mutate(g.id, v ? "active" : "paused")).ok) toast(v ? "เปิดรับงานแล้ว ลูกค้าเห็นบริการนี้" : "พักบริการไว้ ลูกค้าจะไม่เห็นในรายการ", "info");
                        }}
                      />
                      {g.status === "paused" ? "พักไว้" : "เปิดรับงาน"}
                    </label>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/freelance/${g.id}`}>
                        <Eye aria-hidden /> ดู
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="soft">
                      <Link href={`/ant/services/${g.id}`}>
                        <PencilLine aria-hidden /> แก้ไข
                      </Link>
                    </Button>
                  </div>
                  <p className="-mt-1 text-xs text-ink-muted">พักไว้ = ลูกค้าไม่เห็นในรายการ แต่ลิงก์เดิมยังเปิดได้</p>
                </Card>
              </li>
            ))}
            {/* เพิ่มบริการ = ทำไม่บ่อย → ต่อท้ายรายการ ไม่ใช่ปุ่มส้มขวาบน (D-097) */}
            <li>
              <AddRow href="/ant/services/new" label="เพิ่มบริการใหม่" />
            </li>
          </ul>
        ) : (
          <EmptyState
            goose="wave"
            title="ยังไม่มีบริการ"
            description="เปิดรับงานตามฝีมือ เช่น ทำเว็บ ออกแบบ ถ่ายรูป ติว ซ่อมคอม — ทำออนไลน์หรือนัดเจอก็ได้"
            action={
              <Button asChild>
                <Link href="/ant/services/new">
                  <Plus aria-hidden /> เปิดบริการแรก
                </Link>
              </Button>
            }
          />
        )}

        <section aria-labelledby="how-earn" className="flex flex-col gap-2 rounded-[22px] bg-grass-100/60 p-4">
          <h2 id="how-earn" className="flex items-center gap-2 font-semibold text-ink">
            <BriefcaseBusiness className="size-5 text-grass-700" aria-hidden /> รับงานฟรีแลนซ์ทำงานยังไง
          </h2>
          <ol className="flex flex-col gap-1.5 text-sm text-ink-soft">
            {HOW_TO_EARN.map((s, i) => (
              <li key={s} className="flex gap-2">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-grass-700">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
          <p className="text-xs text-ink-muted">{FREELANCE_RULE}</p>
        </section>
      </div>
    </>
  );
}

/* ================================================================== */
/* N4 สร้าง/แก้บริการ                                                      */
/* ================================================================== */

const EMOJI_BY_CAT: Record<SkillCategory, string[]> = {
  web: ["💻", "🛍️", "📱", "🌐"],
  design: ["🎨", "✏️", "🖼️", "📊"],
  photo: ["📷", "🎬", "🎞️", "🎓"],
  writing: ["🌐", "📝", "📚", "✍️"],
  tutor: ["📐", "🧮", "🐍", "🧲"],
  cad: ["🧊", "🛠️", "📏", "🤖"],
  it: ["🛠️", "💻", "📈", "🖨️"],
  event: ["🎸", "🎤", "🎹", "🎉"],
  other: ["✨", "💄", "💐", "🧶"],
};

/** ตัวอย่างในช่องกรอกตามหมวด (หมวดถ่ายรูปไม่ควรเห็นตัวอย่าง "ทำเว็บไซต์ร้านค้า") */
const EXAMPLES: Record<SkillCategory, { title: string; summary: string; includes: string }> = {
  web: { title: "เช่น ทำเว็บไซต์ร้านค้า / ร้านกาแฟ", summary: "เช่น เว็บสวยบนมือถือ มีเมนู แผนที่ ปุ่มแชท LINE", includes: "เว็บ 1 หน้า\nใส่สินค้า 10 รายการ" },
  design: { title: "เช่น ออกแบบโลโก้ร้าน / โปสเตอร์โปรโมชัน", summary: "เช่น โลโก้มินิมอล ส่งไฟล์ครบ ใช้ได้ทั้งป้ายและโซเชียล", includes: "โลโก้ 2 แบบให้เลือก\nไฟล์ PNG + PDF" },
  photo: { title: "เช่น ถ่ายรูปรับปริญญา / ถ่ายรูปสินค้า", summary: "เช่น ถ่ายในมอ แต่งสีให้ ส่งไฟล์ภายใน 3 วัน", includes: "ถ่าย 1 ชั่วโมง\nแต่งสี 20 รูป" },
  writing: { title: "เช่น แปลเอกสารไทย–อังกฤษ / เขียนแคปชันขายของ", summary: "เช่น แปลเป็นธรรมชาติ ตรวจคำผิดให้ ส่งไว", includes: "แปล 1 หน้า A4\nตรวจทาน 1 รอบ" },
  tutor: { title: "เช่น ติวคณิต ม.ปลาย / สอนเขียน Python", summary: "เช่น ติวตัวต่อตัว อธิบายช้า ๆ มีแบบฝึกหัดให้", includes: "ติว 2 ชั่วโมง\nสรุปเนื้อหา PDF" },
  cad: { title: "เช่น ขึ้นโมเดล 3D สำหรับพิมพ์ / เขียนแบบชิ้นงาน", summary: "เช่น ส่งไฟล์พร้อมพิมพ์ ปรับขนาดได้", includes: "โมเดล 1 ชิ้น\nไฟล์ STL + STEP" },
  it: { title: "เช่น ลงวินโดวส์ ล้างเครื่อง / ทำสูตร Excel อัตโนมัติ", summary: "เช่น นัดในมอ เสร็จในวันเดียว สำรองข้อมูลให้ก่อน", includes: "ลงวินโดวส์ + ไดรเวอร์\nสำรองข้อมูลให้ก่อน" },
  event: { title: "เช่น เล่นดนตรีสดงานเลี้ยง / พิธีกรงานวันเกิด", summary: "เช่น เพลงอะคูสติก เลือกเพลงได้ มีเครื่องเสียงเล็ก", includes: "เล่นสด 1 ชั่วโมง\nเลือกเพลงได้ 10 เพลง" },
  other: { title: "เช่น แต่งหน้ารับปริญญา / ทำช่อดอกไม้", summary: "เช่น นัดในมอ ใช้อุปกรณ์ของฉันเอง", includes: "งาน 1 ชิ้น/1 ครั้ง\nปรับตามที่ตกลงในแชท" },
};

const TONES: Tone[] = ["orange", "sky", "grass", "sun", "red", "ink"];
export function GigEditorScreen() {
  const params = useParams<{ id?: string }>();
  const id = params.id && params.id !== "new" ? params.id : undefined;
  const { data: gig, loading } = useQuery(id ? `gig:${id}` : null, () => data.getGig(id ?? ""));
  const { data: session } = useQuery("session", () => data.getSession());
  if (id && ((loading && !gig) || (gig && !session))) return <PageSkeleton />;
  if (id && !gig)
    return (
      <>
        <TopBar title="บริการ" backHref="/ant/services" />
        <EmptyState goose="error" title="ไม่พบบริการนี้" />
      </>
    );
  // บริการของคนอื่น → ไม่ให้เห็นฟอร์มแก้ไข (ฐานข้อมูลกันการบันทึกอยู่แล้ว · P-05) พาไปดูหน้าบริการแทน
  if (gig && session && gig.ownerId !== session.userId)
    return (
      <>
        <TopBar title="แก้ไขบริการ" backHref="/ant/services" />
        <EmptyState
          goose="serious"
          title="ไม่ใช่บริการของคุณ"
          description="แก้ไขได้เฉพาะบริการที่คุณเปิดเอง · ดูบริการนี้ในหน้าฟรีแลนซ์ได้"
          action={
            <Button asChild>
              <Link href={`/freelance/${gig.id}`}>ดูหน้าบริการ</Link>
            </Button>
          }
        />
      </>
    );
  return <GigEditor key={gig?.id ?? "new"} gig={gig ?? undefined} />;
}

function GigEditor({ gig }: { gig?: Gig }) {
  const router = useRouter();
  const create = useMutation(data.createGig);
  const update = useMutation(data.updateGig);
  // บริการใหม่ยังไม่เลือกหมวดให้ (ต้องเลือกเอง)
  const [category, setCategory] = useState<SkillCategory | null>(gig?.category ?? null);
  const [customType, setCustomType] = useState(gig?.customType ?? "");
  const [tagsText, setTagsText] = useState((gig?.tags ?? []).join(", "));
  const tags = parseTags(tagsText);
  const [title, setTitle] = useState(gig?.title ?? "");
  const [summary, setSummary] = useState(gig?.summary ?? "");
  const [description, setDescription] = useState(gig?.description ?? "");
  const [mode, setMode] = useState<WorkMode>(gig?.mode ?? "online");
  const [area, setArea] = useState(gig?.area ?? "");
  const [emoji, setEmoji] = useState(gig?.emoji ?? EMOJI_BY_CAT[gig?.category ?? "other"][0]);
  const [tone, setTone] = useState<Tone>(gig?.tone ?? "sky");
  // ราคาเริ่มต้น = ขั้นต่ำที่รับงาน ไม่มีเพดาน · ลูกค้าส่งรายละเอียดแล้วคุณส่งใบเสนอราคา (D-094 แทนแพ็กเกจ)
  const [minPrice, setMinPrice] = useState(gig ? String(gig.minPrice) : "");
  const [days, setDays] = useState(String(gig?.days ?? 3));
  const [includes, setIncludes] = useState((gig?.includes ?? []).join("\n"));
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(gig?.portfolio ?? []);
  const photoInput = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const skill = category ? skillOf(category) : undefined;
  const ex = category ? EXAMPLES[category] : undefined;

  const errors = {
    category: !category ? "เลือกหมวดบริการก่อน" : undefined,
    customType: category === "other" && (customType.trim().length < 2 || customType.trim().length > CUSTOM_TYPE_MAX) ? `ตั้งชื่อประเภทงาน 2–${CUSTOM_TYPE_MAX} ตัวอักษร` : undefined,
    title: title.trim().length < 8 ? "ตั้งชื่อบริการอย่างน้อย 8 ตัวอักษร" : undefined,
    summary: summary.trim().length < 8 ? "เขียนสรุปอย่างน้อย 8 ตัวอักษร ว่าลูกค้าจะได้อะไร" : undefined,
    area: mode !== "online" && !area.trim() ? "บอกพื้นที่ที่รับนัด เช่น ในมอ บางมด" : undefined,
    minPrice: !minPrice ? "ใส่ราคาเริ่มต้น" : Number(minPrice) < 50 || Number(minPrice) > 100000 ? "฿50–100,000" : undefined,
    days: !(Number(days) >= 1 && Number(days) <= 60) ? "1–60 วัน" : undefined,
    includes: !includes.trim() ? "บอกอย่างน้อย 1 ข้อว่าบริการนี้ทำอะไรได้บ้าง" : undefined,
  };
  // ลำดับช่องที่ผิดตามหน้าจอ (ใช้เลื่อนไปช่องแรกที่ต้องแก้)
  const firstError: [string, string | undefined][] = [
    ["ed-cat", errors.category],
    ["gig-type", errors.customType],
    ["gig-title", errors.title],
    ["gig-summary", errors.summary],
    ["gig-area", errors.area],
    ["gig-min", errors.minPrice && `ราคาเริ่มต้น: ${errors.minPrice}`],
    ["gig-days", errors.days && `ระยะเวลา: ${errors.days}`],
    ["gig-includes", errors.includes],
  ];
  const shown = (msg?: string) => (tried ? msg : undefined);

  const save = async () => {
    setTried(true);
    const bad = firstError.find(([, msg]) => msg);
    if (bad || !category) {
      toast(bad?.[1] ?? "เลือกหมวดบริการก่อน", "error");
      const el = document.getElementById(bad?.[0] ?? "ed-cat");
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true });
      return;
    }
    const input = {
      category,
      customType: category === "other" ? customType : undefined,
      tags,
      title,
      summary,
      description,
      mode,
      area,
      emoji,
      tone,
      minPrice: Number(minPrice),
      days: Number(days),
      includes: includes
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      portfolio,
    };
    // replace: ย้อนกลับแล้วไม่ตกไปฟอร์มเปล่า
    if (gig) {
      if ((await update.mutate(gig.id, input)).ok) {
        toast("บันทึกบริการแล้ว", "success");
        router.replace("/ant/services");
      }
    } else {
      const res = await create.mutate(input);
      if (res.ok) {
        toast("เปิดบริการแล้ว ลูกค้าเห็นในหน้าฟรีแลนซ์แล้ว", "success");
        router.replace(`/freelance/${res.value.id}`);
      }
    }
  };

  return (
    <>
      <TopBar title={gig ? "แก้ไขบริการ" : "เปิดบริการใหม่"} subtitle="ลูกค้าเห็นข้อมูลนี้ในหน้าบริการ" backHref="/ant/services" />
      <div className="flex flex-col gap-6 px-4 pb-32">
        {/* ตัวอย่าง */}
        <div className="flex items-center gap-3 rounded-[22px] bg-white p-3 shadow-soft">
          <GigCover gig={{ emoji, tone }} className="size-16 shrink-0" />
          <div className="min-w-0">
            <p className="text-xs text-ink-muted">ตัวอย่างการ์ดที่ลูกค้าเห็น</p>
            <p className="line-clamp-2 font-semibold text-ink">{title || "ชื่อบริการของคุณ"}</p>
            <WorkModeTag mode={mode} className="mt-1" />
          </div>
        </div>

        <section className="flex scroll-mt-20 flex-col gap-3" aria-labelledby="ed-cat-title" id="ed-cat">
          <h2 id="ed-cat-title" className="font-semibold text-ink">
            1. หมวดบริการ
          </h2>
          <div role="radiogroup" aria-label="หมวดบริการ" aria-invalid={Boolean(shown(errors.category))} className="grid grid-cols-5 gap-x-1 gap-y-3">
            {SKILL_CATEGORIES.map((s) => (
              <SkillIcon
                key={s.key}
                skill={s}
                selected={category === s.key}
                onClick={() => {
                  setCategory(s.key);
                  if (!gig) {
                    setEmoji(EMOJI_BY_CAT[s.key][0]);
                    setTone(s.tone);
                  }
                }}
              />
            ))}
          </div>
          {shown(errors.category) ? (
            <p role="alert" className="text-sm font-medium text-red-700">
              {errors.category}
            </p>
          ) : null}
          {category === "other" ? (
            <Field label="ประเภทงาน (ตั้งชื่อเอง)" htmlFor="gig-type" error={shown(errors.customType)} hint="ลูกค้าเห็นชื่อนี้แทนชื่อหมวด · ประเภทที่มีคนทำเยอะ ทีมงานจะเพิ่มเป็นหมวดใหม่">
              <Input
                id="gig-type"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                maxLength={CUSTOM_TYPE_MAX}
                aria-invalid={Boolean(shown(errors.customType))}
                placeholder="เช่น แต่งหน้า/ทำผม, ทำช่อดอกไม้, พากย์เสียง"
              />
            </Field>
          ) : (
            <p className="text-sm text-ink-muted">{category ? "ไม่มีหมวดที่ตรงกับงานของคุณ? เลือก “อื่น ๆ” แล้วตั้งชื่อประเภทงานเองได้" : "เลือกหมวดที่ตรงกับงานของคุณ · ไม่มีหมวดที่ตรง? เลือก “อื่น ๆ” แล้วตั้งชื่อเอง"}</p>
          )}
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="ed-info">
          <h2 id="ed-info" className="font-semibold text-ink">
            2. บอกลูกค้าว่ารับทำอะไร
          </h2>
          <Field
            label="ชื่อบริการ"
            htmlFor="gig-title"
            error={shown(errors.title)}
            hint={skill && category !== "other" ? `เช่น ${skill.hint.split(" ")[0]} — บอกให้ชัดว่าลูกค้าจะได้อะไร` : "บอกให้ชัดว่าลูกค้าจะได้อะไร"}
          >
            <Input
              id="gig-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={70}
              aria-invalid={Boolean(shown(errors.title))}
              placeholder={ex?.title ?? "เลือกหมวดก่อน แล้วจะมีตัวอย่างให้"}
            />
          </Field>
          <Field label="สรุปหนึ่งบรรทัด" htmlFor="gig-summary" error={shown(errors.summary)}>
            <Input
              id="gig-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              maxLength={80}
              aria-invalid={Boolean(shown(errors.summary))}
              placeholder={ex?.summary ?? "ลูกค้าจะได้อะไร ทำงานแบบไหน"}
            />
          </Field>
          <Field label="รายละเอียด" htmlFor="gig-desc" optional hint="ทำงานยังไง ใช้เครื่องมืออะไร ส่งงานเป็นไฟล์แบบไหน">
            <Textarea id="gig-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} maxLength={600} />
          </Field>
          <Field label="คำค้นหา" htmlFor="gig-tags" optional hint={`คั่นด้วยจุลภาค ไม่เกิน ${TAG_LIMIT} คำ · ช่วยให้ลูกค้าค้นเจอ เช่น โปรแกรมที่ใช้ งานที่ถนัด`}>
            <Input id="gig-tags" value={tagsText} onChange={(e) => setTagsText(e.target.value)} maxLength={140} placeholder="เช่น Figma, Canva, โลโก้มินิมอล" />
          </Field>
          {tags.length ? (
            <ul className="-mt-1 flex flex-wrap gap-1.5" aria-label="คำค้นที่ลูกค้าจะเห็น">
              {tags.map((t) => (
                <li key={t} className="rounded-full bg-cream-deep px-2.5 py-1 text-xs font-medium text-ink-soft">
                  #{t}
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="ed-mode">
          <h2 id="ed-mode" className="font-semibold text-ink">
            3. ทำงานแบบไหน
          </h2>
          <div role="radiogroup" aria-label="วิธีทำงาน" className="flex flex-wrap gap-2">
            {(["online", "onsite", "both"] as WorkMode[]).map((m) => (
              <Chip key={m} role="radio" selected={mode === m} onClick={() => setMode(m)} icon={m === "online" ? <Laptop /> : <MapPin />}>
                {WORK_MODE[m].label}
              </Chip>
            ))}
          </div>
          <p className="text-sm text-ink-muted">{WORK_MODE[mode].hint}</p>
          {mode !== "online" ? (
            <>
              <Field label="รับนัดเจอที่ไหน" htmlFor="gig-area" error={shown(errors.area)} hint="บอกพื้นที่กว้าง ๆ ไม่ต้องบอกที่อยู่บ้าน">
                <Input id="gig-area" value={area} onChange={(e) => setArea(e.target.value)} aria-invalid={Boolean(shown(errors.area))} placeholder="เช่น ในมอ บางมด หรือร้านลูกค้าแถวฝั่งธนฯ" />
              </Field>
              <p className="rounded-xl bg-sun-100 px-3 py-2 text-xs text-ink-soft">{ONSITE_RULE}</p>
            </>
          ) : null}
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="ed-price">
          <h2 id="ed-price" className="font-semibold text-ink">
            4. ราคาเริ่มต้นและขอบเขตงาน
          </h2>
          <p className="-mt-1 text-sm text-ink-muted">ราคาต่ำสุดที่คุณรับ ไม่มีเพดาน · ลูกค้าส่งรายละเอียดมา แล้วคุณส่งใบเสนอราคา (ไม่ต่ำกว่านี้) ลูกค้ากดรับหรือปฏิเสธได้</p>
          <Card className="flex flex-col gap-3 p-4">
            <div className="grid grid-cols-2 gap-2">
              <Field label="ราคาเริ่มต้น (บาท)" htmlFor="gig-min" error={shown(errors.minPrice)}>
                <BahtInput id="gig-min" value={minPrice} maxDigits={6} onChange={setMinPrice} aria-invalid={Boolean(shown(errors.minPrice)) || undefined} placeholder="เช่น 500" />
              </Field>
              <Field label={mode === "onsite" ? "นัดได้ใน (วัน)" : "ส่งงานโดยทั่วไป (วัน)"} htmlFor="gig-days" error={shown(errors.days)}>
                <Input id="gig-days" inputMode="numeric" value={days} aria-invalid={Boolean(shown(errors.days))} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
              </Field>
            </div>
            <Field label="บริการนี้ทำอะไรได้บ้าง" htmlFor="gig-includes" error={shown(errors.includes)} hint="1 บรรทัดต่อ 1 ข้อ · ราคาจริงของแต่ละงานบอกในใบเสนอราคา">
              <Textarea
                id="gig-includes"
                value={includes}
                onChange={(e) => setIncludes(e.target.value)}
                rows={3}
                aria-invalid={Boolean(shown(errors.includes))}
                placeholder={ex?.includes ?? "สิ่งที่ลูกค้าได้ 1 ข้อต่อบรรทัด"}
              />
            </Field>
          </Card>
        </section>

        <section className="flex flex-col gap-3" aria-labelledby="ed-look">
          <h2 id="ed-look" className="font-semibold text-ink">
            5. ภาพปกและผลงาน
          </h2>
          <div role="radiogroup" aria-label="ไอคอนปก" className="flex flex-wrap gap-2">
            {EMOJI_BY_CAT[category ?? "other"].map((e) => (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={emoji === e}
                aria-label={`ไอคอน ${e}`}
                onClick={() => setEmoji(e)}
                className={cn("press grid size-12 place-items-center rounded-2xl bg-white text-2xl shadow-soft", emoji === e && "ring-2 ring-orange-500")}
              >
                <ArtGlyph emoji={e} className="text-[26px]" />
              </button>
            ))}
          </div>
          <p className="-mb-1 text-sm font-semibold text-ink">สีพื้นหลังปก</p>
          <div role="radiogroup" aria-label="สีพื้นหลังปก" className="flex gap-2">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tone === t}
                aria-label={`สี ${t}`}
                onClick={() => setTone(t)}
                className={cn("press size-9 rounded-full", TONE_SOFT_BG[t], tone === t && "ring-2 ring-orange-500 ring-offset-2 ring-offset-cream")}
              />
            ))}
          </div>
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="text-base font-semibold text-ink">ผลงาน / ภาพประกอบ</p>
              <p className="text-sm text-ink-muted">แนะนำตัวผ่านผลงาน: เคยทำให้ใคร ทำอะไร ผลเป็นอย่างไร · ใส่ได้สูงสุด {PORTFOLIO_MAX} รูป</p>
            </div>
            <span className="shrink-0 rounded-full bg-orange-50 px-2.5 py-1 text-xs font-bold tabular-nums text-orange-700">
              {portfolio.length}/{PORTFOLIO_MAX}
            </span>
          </div>
          <ul className="flex flex-col gap-2.5">
            {portfolio.map((p, i) => (
              <li key={p.id} className="flex gap-2.5 rounded-2xl bg-white p-2.5 shadow-soft">
                <GigCover gig={p} className="size-20 shrink-0 rounded-xl" />
                <div className="grid min-w-0 flex-1 gap-1.5">
                  <Input
                    aria-label={`ชื่อผลงานที่ ${i + 1}`}
                    value={p.title}
                    maxLength={60}
                    onChange={(e) => setPortfolio((list) => list.map((x) => (x.id === p.id ? { ...x, title: e.target.value } : x)))}
                    placeholder="ชื่อผลงาน เช่น โลโก้ร้านชานม"
                    className="h-10"
                  />
                  <Input
                    aria-label={`ทำให้ใครผลงานที่ ${i + 1}`}
                    value={p.client ?? ""}
                    maxLength={60}
                    onChange={(e) => setPortfolio((list) => list.map((x) => (x.id === p.id ? { ...x, client: e.target.value } : x)))}
                    placeholder="ทำให้ใคร เช่น ชมรมดนตรี มจธ."
                    className="h-10"
                  />
                  <Input
                    aria-label={`คำอธิบายผลงานที่ ${i + 1}`}
                    value={p.caption}
                    maxLength={200}
                    onChange={(e) => setPortfolio((list) => list.map((x) => (x.id === p.id ? { ...x, caption: e.target.value } : x)))}
                    placeholder="ทำอะไร ผลเป็นยังไง"
                    className="h-10"
                  />
                  <BahtInput
                    aria-label={`ราคางานของผลงานที่ ${i + 1} (ไม่บังคับ)`}
                    value={p.price ? String(p.price) : ""}
                    maxDigits={6}
                    onChange={(v) => setPortfolio((list) => list.map((x) => (x.id === p.id ? { ...x, price: v ? Number(v) : undefined } : x)))}
                    placeholder="ราคางานนี้ (ไม่บังคับ)"
                    className="h-10"
                  />
                </div>
                <Button variant="ghost" size="icon-sm" aria-label="ลบผลงานนี้" onClick={() => setPortfolio((list) => list.filter((x) => x.id !== p.id))}>
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          {portfolio.length < PORTFOLIO_MAX ? (
            <>
              <input
                ref={photoInput}
                id="gig-photos"
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                aria-label="เพิ่มรูปผลงาน (เลือกได้หลายรูปพร้อมกัน)"
                onChange={async (e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  const room = PORTFOLIO_MAX - portfolio.length;
                  if (!files.length) return;
                  if (files.length > room) toast(`เพิ่มได้อีก ${room} รูป (สูงสุด ${PORTFOLIO_MAX}) — ตัดส่วนที่เกินออก`, "info");
                  setPhotoBusy(true);
                  const added: PortfolioItem[] = [];
                  for (const f of files.slice(0, room)) {
                    try {
                      const photo = await fileToImage(f, 800, 0.72);
                      added.push({
                        id: `pf-${Date.now().toString(36)}-${added.length}`,
                        title: f.name.replace(/\.[^.]+$/, "").slice(0, 40),
                        caption: "",
                        emoji: "🖼️",
                        tone: TONES[added.length % TONES.length],
                        photo,
                      });
                    } catch (err) {
                      toast(err instanceof Error ? err.message : "อัปโหลดรูปไม่สำเร็จ", "error");
                    }
                  }
                  setPortfolio((list) => [...list, ...added].slice(0, PORTFOLIO_MAX));
                  setPhotoBusy(false);
                }}
              />
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" loading={photoBusy} onClick={() => photoInput.current?.click()}>
                  <ImagePlus aria-hidden /> เพิ่มรูปผลงาน
                </Button>
                <Button
                  variant="ghost"
                  onClick={() =>
                    setPortfolio((list) => [
                      ...list,
                      { id: `pf-${Date.now().toString(36)}`, title: "", caption: "", emoji: EMOJI_BY_CAT[category ?? "other"][list.length % 4], tone: TONES[list.length % TONES.length] },
                    ])
                  }
                >
                  <Plus aria-hidden /> เพิ่มแบบไม่มีรูป
                </Button>
              </div>
            </>
          ) : (
            <p className="text-center text-xs text-ink-muted">ครบ {PORTFOLIO_MAX} รูปแล้ว — ลบบางรายการก่อนถึงจะเพิ่มได้</p>
          )}
        </section>

        <p className="flex items-start gap-2 text-xs text-ink-muted">
          <Megaphone className="mt-0.5 size-4 shrink-0" aria-hidden />
          {FREELANCE_RULE} · ระบบตรวจข้อความอัตโนมัติก่อนเปิดบริการ
        </p>
      </div>
      <StickyAction>
        <Button size="lg" className="w-full" loading={create.pending || update.pending} onClick={save}>
          {gig ? "บันทึกการแก้ไข" : "เปิดบริการนี้"}
        </Button>
      </StickyAction>
    </>
  );
}

/** การ์ดสรุปรายได้ (ใช้ซ้ำได้) */
export function EarningsLink() {
  return (
    <Link href="/ant/wallet" className="press flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
      <Wallet className="size-5 text-ink-soft" aria-hidden />
      <span className="flex-1 text-sm font-semibold">กระเป๋าเงิน</span>
      <ChevronRight className="size-5 text-ink-muted" aria-hidden />
    </Link>
  );
}
