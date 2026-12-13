"use client";

import { TaskId } from "@/components/ui/task-id";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ArrowUpDown, Ban, ChevronRight, EyeOff, FlaskConical, LogOut, MessageCircle, PackageCheck, ReceiptText, Star } from "lucide-react";
import { data, useMutation, useQuery, type Task, type TaskStatus, type WithdrawReason } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { heldAmount, releasedMilestones } from "@/lib/money";
import { serviceFor, taskKindLabel, effectiveFee } from "@/lib/services";
import { AUTO_RELEASE_HOURS, canConfirmReceived, canWithdraw, contactRevealed, WITHDRAW_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { nextOpenLabel } from "@/lib/store-hours";
import { AutoReleaseNote } from "@/components/ui/auto-release";
import { Goose } from "@/components/goose/goose";
import { MyGooseWalker } from "@/components/goose/my-goose";
import { RequestBoard } from "@/features/request/request-board";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArtGlyph, TaskArt } from "@/components/ui/task-art";
import { taskEmoji } from "@/lib/campus";
import { BahtInput } from "@/components/ui/baht-input";
import { PosterPicker } from "@/components/ui/poster-picker";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { DeliverWorkCard, DeliveryHistory, FreelanceBrief } from "@/features/freelance/work-blocks";
import { SafetyActions } from "@/components/ui/safety-actions";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge, StatusTracker } from "@/components/ui/status-tracker";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MaskedContact, RatingStars } from "@/components/ui/task-bits";
import { TopBar } from "@/components/ui/top-bar";
import { HandoffPhoto, Receipt, ReceiptPhoto, shortRef } from "@/components/ui/task-blocks";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { demoBots } from "@/lib/demo-scope";

type JobSort = "new" | "fee" | "soon";

/** ข้อความบอกเรื่องสำรองจ่าย: ตลาด = ระบบจ่ายผู้ขายเอง · งานหิ้วที่มีค่าของ = สำรองจ่ายแล้วได้คืน */
function advanceNote(t: Task) {
  if (t.kind === "market") return " · ไม่ต้องสำรองจ่าย ระบบโอนค่าของให้ผู้ขายเอง";
  return t.itemsTotal ? ` · ต้องสำรองจ่ายค่าของ ${baht(t.itemsTotal)} (ได้คืนพร้อมค่าหิ้ว)` : "";
}

/** N1c บอร์ดงานด่วนในมอ (โหมดรับงาน): งานรอคนรับ (กรอง/เรียง/รับได้ทันที) · ขอยืมของ — หน้าหลักโหมดรับงานอยู่ที่ features/provider */
export function CampusBoardScreen() {
  const router = useRouter();
  const { data: jobs, loading } = useQuery("open-jobs", () => data.listOpenJobs());
  const { data: mine } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: board } = useQuery("request-board", () => data.listRequestBoard());
  const [kind, setKind] = useState<Task["kind"] | "all">("all");
  const [sort, setSort] = useState<JobSort>("new");
  const [accepting, setAccepting] = useState<Task | null>(null);
  const accept = useMutation(data.acceptJob);
  const { data: stores } = useQuery("stores:all", () => data.listStores("all"));
  const closedNoteOf = (t: Task) => {
    if (t.kind !== "food" || !stores) return null;
    const ids = new Set([t.storeId, ...t.items.map((i) => i.storeId)].filter(Boolean));
    const closed = stores.find((x) => ids.has(x.id) && !x.isOpen);
    return closed ? `ร้านปิดอยู่ · ${nextOpenLabel(closed.openHours) ?? `เปิด ${closed.openHours}`}` : null;
  };
  const doing = mine?.filter((t) => ["awaiting_payment", "paid", "in_progress", "delivered"].includes(t.status)) ?? [];

  const kinds = [...new Set((jobs ?? []).map((t) => t.kind))];
  const shown = (jobs ?? [])
    .filter((t) => kind === "all" || t.kind === kind)
    .sort((a, b) => (sort === "fee" ? effectiveFee(b) - effectiveFee(a) : sort === "soon" ? (a.expiresAt ?? "9").localeCompare(b.expiresAt ?? "9") : b.createdAt.localeCompare(a.createdAt)));

  return (
    <div className="flex flex-col gap-4 pb-2">
      <TopBar title="งานด่วนในมอ" subtitle="กดรับตามค่าหิ้วที่คนฝากตั้ง" backHref="/ant" />
      {doing.length > 0 ? (
        <Link href="/ant/jobs" className="press mx-4 flex items-center gap-3 rounded-2xl bg-orange-50 px-3.5 py-3">
          <PackageCheck className="size-5 shrink-0 text-orange-700" aria-hidden />
          <span className="flex-1 text-sm font-semibold text-ink">คุณมี {doing.length} งานที่กำลังทำ</span>
          <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
        </Link>
      ) : null}

      <div className="flex flex-col gap-4 px-4">
        <Tabs defaultValue="jobs">
          <TabsList>
            <TabsTrigger value="jobs">งานรอคนรับ {jobs?.length ? `(${jobs.length})` : ""}</TabsTrigger>
            <TabsTrigger value="requests">ขอยืมของ {board?.length ? `(${board.length})` : ""}</TabsTrigger>
          </TabsList>
          <TabsContent value="requests">
            <RequestBoard />
          </TabsContent>
          <TabsContent value="jobs" className="flex flex-col gap-3">
            {loading && !jobs ? (
              <ListSkeleton rows={3} />
            ) : jobs && jobs.length > 0 ? (
              <>
                <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="กรองและเรียงงาน">
                  <label className="relative shrink-0">
                    <span className="sr-only">เรียงงานตาม</span>
                    <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-soft" aria-hidden />
                    <select
                      id="ant-sort"
                      value={sort}
                      onChange={(e) => setSort(e.target.value as JobSort)}
                      className="h-10 appearance-none rounded-full bg-white pl-9 pr-4 text-sm font-medium text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
                    >
                      <option value="new">ใหม่ล่าสุด</option>
                      <option value="fee">ค่าหิ้วสูงสุด</option>
                      <option value="soon">ใกล้หมดเวลา</option>
                    </select>
                  </label>
                  <Chip selected={kind === "all"} onClick={() => setKind("all")}>
                    ทั้งหมด
                  </Chip>
                  {kinds.map((k) => {
                    const s = serviceFor(k);
                    return (
                      <Chip key={k} selected={kind === k} onClick={() => setKind(k)} icon={<ArtGlyph emoji={taskEmoji({ kind: k })} />}>
                        {s.short}
                      </Chip>
                    );
                  })}
                </div>
                {shown.map((t) => (
                  <JobCard key={t.id} task={t} onAccept={() => setAccepting(t)} closedNote={closedNoteOf(t)} />
                ))}
                <p className="text-center text-xs text-ink-muted">คนฝากจ่ายให้ระบบถือไว้หลังคุณรับ · งานที่มีคนรับหรือหมดเวลาจะหายจากรายการทันที</p>
              </>
            ) : (
              <Card className="overflow-hidden p-4">
                <MyGooseWalker track="ant" label="ห่านนักหิ้วเดินรองานใหม่" />
                <p className="mt-1 text-center font-semibold">ยังไม่มีงานใหม่</p>
                <p className="text-center text-sm text-ink-muted">เดี๋ยวมีงานเข้ามา เราจะแจ้งเตือน</p>
              </Card>
            )}
          </TabsContent>
        </Tabs>
        <DemoBanner />
      </div>

      <ConfirmDialog
        open={Boolean(accepting)}
        onOpenChange={(v) => !v && setAccepting(null)}
        title={accepting ? `รับงานนี้ · ค่าหิ้ว ${baht(accepting.fee)}?` : ""}
        description={accepting ? `${accepting.title} — รับแล้วคุณเป็นผู้รับผิดชอบงานนี้ คนฝากจะชำระเงิน (ระบบถือเงินไว้) แล้วจึงเริ่มงานได้${advanceNote(accepting)}` : ""}
        confirmLabel="รับงาน"
        cancelLabel="ยังไม่รับ"
        tone="primary"
        onConfirm={async () => {
          if (!accepting) return;
          const res = await accept.mutate(accepting.id);
          if (!res.ok) return;
          toast("รับงานแล้ว รอคนฝากชำระเงิน", "success");
          router.push(`/ant/jobs/${accepting.id}`);
        }}
      />
    </div>
  );
}

/** เนื้อการ์ดงาน: มี href = ลิงก์ไปหน้ารับงาน · ไม่มี = ดูอย่างเดียว (โหมดจ้าง/ฝากงาน · D-055) */
function CardBody({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href) return <div className="flex flex-col gap-3">{children}</div>;
  return (
    <Link href={href} className="flex flex-col gap-3 rounded-xl outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      {children}
    </Link>
  );
}

/** การ์ดงานรอคนรับ: ค่าหิ้วเด่น เส้นทางรับ→ส่ง เวลาที่เหลือ · ปุ่มเสนอค่าหิ้ว + รับงานทันที (ไม่ส่ง onAccept = ดูอย่างเดียว) */
export function JobCard({ task: t, onAccept, viewOnly = false, closedNote = null }: { task: Task; onAccept?: () => void; viewOnly?: boolean; closedNote?: string | null }) {
  const same = t.pickup.label === t.dropoff.label;
  return (
    <article className="flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-soft">
      <CardBody href={viewOnly ? undefined : `/ant/jobs/${t.id}`}>
        <div className="flex items-start gap-3">
          <TaskArt task={t} />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 font-semibold leading-snug text-ink">{t.title}</p>
            <span className="text-xs text-ink-muted">
              {taskKindLabel(t)} · {timeAgo(t.createdAt)}
              {/* คนฝากแก้ไขหลังโพสต์ → บอกชัด ๆ ให้อ่านรายละเอียดล่าสุดก่อนรับ (D-071) */}
              {t.editedAt ? <span className="ml-1 rounded-full bg-sun-100 px-1.5 py-0.5 font-semibold text-sun-700">แก้ไขแล้ว {timeAgo(t.editedAt)}</span> : null}
            </span>
          </div>
          <div className="shrink-0 text-right">
            <span className="block text-[11px] text-ink-muted">ค่าหิ้ว</span>
            {t.openPrice ? (
              <>
                <span className="block text-base font-bold leading-tight text-orange-700">เสนอราคา</span>
                {t.suggestedFee ? <span className="block text-[11px] text-ink-muted">ทั่วไป ~{baht(t.suggestedFee)}</span> : null}
              </>
            ) : (
              <span className="text-xl font-bold leading-none text-orange-700">{baht(t.fee)}</span>
            )}
          </div>
        </div>
        <ol aria-label="เส้นทาง" className="flex flex-col gap-1.5 rounded-2xl bg-cream px-3 py-2.5 text-sm">
          {same ? null : (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-2.5 shrink-0 rounded-full border-2 border-orange-500 bg-white" />
              <span className="w-9 shrink-0 text-xs text-ink-muted">รับที่</span>
              <span className="truncate font-medium text-ink">{t.pickup.label.split(" · ")[0]}</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-grass-500" />
            <span className="w-9 shrink-0 text-xs text-ink-muted">{same ? "นัดเจอ" : "ส่งที่"}</span>
            <span className="truncate font-medium text-ink">{t.dropoff.label}</span>
          </li>
        </ol>
      </CardBody>
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {t.kind === "market" ? (
            <span className="rounded-full bg-grass-100 px-2.5 py-1 text-xs font-medium text-grass-700">ไม่ต้องสำรองจ่าย</span>
          ) : t.itemsTotal ? (
            <span className="rounded-full bg-sun-100 px-2.5 py-1 text-xs font-medium text-sun-700">สำรองจ่าย {baht(t.itemsTotal)}</span>
          ) : null}
          {closedNote ? <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">{closedNote}</span> : null}
        </div>
        {onAccept ? (
          <Button size="sm" onClick={onAccept} disabled={Boolean(closedNote)} aria-label={`รับงานทันที: ${t.title}`}>
            รับงาน
          </Button>
        ) : null}
      </div>
      {closedNote ? <p className="-mt-1 text-xs text-red-700">ร้านปิดอยู่ตอนนี้ รับงานได้เมื่อร้านเปิด</p> : null}
    </article>
  );
}

/** ข้อความขั้นปัจจุบันของออเดอร์ร้าน (ฝั่งผู้ขาย) */
const SHOP_STEP: Partial<Record<TaskStatus, string>> = {
  open: "ออเดอร์ใหม่เข้าร้าน",
  awaiting_payment: "รอลูกค้าชำระเงินให้ระบบถือไว้ · ยังไม่ต้องเตรียมของ",
  paid: "ลูกค้าจ่ายแล้ว (ระบบถือเงินไว้) · เตรียมของได้เลย",
  in_progress: "นัดลูกค้ารับที่จุดนัดรับของร้าน แล้วกด “ส่งของแล้ว”",
  delivered: "รอลูกค้ากด “ได้รับของแล้ว” แล้วยอดขายเข้ากระเป๋า",
  released: "ลูกค้ารับของแล้ว ยอดขายเข้ากระเป๋าคุณแล้ว",
};

export function AntJobScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const { data: session } = useQuery("session", () => data.getSession());
  const requesterId = task?.requesterId;
  const { data: requester } = useQuery(requesterId ? `user:${requesterId}` : null, () => data.getUser(requesterId ?? ""));
  // ออเดอร์ร้านนักศึกษา = ร้านของคนที่รับงานนี้เอง (ไม่ใช่งานหิ้ว)
  const storeId = task?.storeId;
  const { data: store } = useQuery(storeId ? `store:${storeId}` : null, () => data.getStore(storeId ?? ""));
  const threadId = task?.antId && task.antId === session?.userId ? task.threadId : undefined;
  const { data: thread } = useQuery(threadId ? `thread:${threadId}` : null, () => data.getThread(threadId ?? ""));
  const [photo, setPhoto] = useState("");
  // ส่งถึงมือ หรือวางไว้ให้ (หน้าห้อง/จุดนัด) — วางไว้ให้ต้องมีรูป (D-101)
  const [handoff, setHandoff] = useState<"hand" | "drop">("hand");
  const [photoTried, setPhotoTried] = useState(false);
  const photoMissing = handoff === "drop" && !photo;
  const [confirm, setConfirm] = useState<null | "accept" | "withdraw" | "deliver" | "cancel-order" | "cancel-freelance">(null);
  const [reason, setReason] = useState<WithdrawReason>("emergency");
  const [note, setNote] = useState("");
  const accept = useMutation(data.acceptJob);
  const start = useMutation(data.startJob);
  const deliver = useMutation(data.deliverJob);
  const withdraw = useMutation(data.withdrawJob);
  const runnerCancel = useMutation(data.runnerCancelJob);
  const extend = useMutation(data.extendFreelanceDeadline);
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDays, setExtendDays] = useState("2");
  const [extendWhy, setExtendWhy] = useState("");
  // ใส่สถานะงานลงใน key ด้วย — ปุ่มจำลองขั้นถัดไปเป็นปุ่มเดิม (task.id เดิม) ถ้าไม่ใส่ ตัวกันกดซ้ำ 1.5 วิ (B-74) จะกลืนการกดขั้นถัดไปเงียบ ๆ
  const simulate = useMutation(useCallback((id: string, _step: string) => data.simulateNext(id), []));
  const block = useMutation(data.blockUser);

  if (loading && !task) return <PageSkeleton />;
  if (!task)
    return (
      <>
        <TopBar title="งาน" backHref="/ant/jobs" />
        <EmptyState goose="error" title="ไม่พบงานนี้" />
      </>
    );
  const mine = task.antId === session?.userId;
  const freelance = task.kind === "freelance";
  const shop = Boolean(store?.ownerId && store.ownerId === task.antId);
  const market = task.kind === "market";
  const errand = !freelance && !shop;
  // งานบริการ (ช่วยยกของ/ต่อคิว/งานอื่น ๆ ที่ไม่มีค่าของ เช่น ถ่ายรูป) ไม่มีของให้ส่ง → ใช้คำว่า "ทำงานเสร็จ"
  const service = task.kind === "custom" && (task.requestCategory === "carry" || task.requestCategory === "queue" || (task.requestCategory === "other" && !(task.itemsTotal > 0)));
  const receiptDue =
    !freelance &&
    !shop &&
    !market &&
    task.status === "in_progress" &&
    !task.receipt &&
    task.itemsTotal > 0 &&
    (["custom", "parcel", "gift"].includes(task.kind) || (task.kind === "food" && task.items.some((i) => i.name.startsWith("เมนูอื่น ๆ"))));
  const client = freelance ? "ผู้จ้าง" : shop ? "ลูกค้า" : "คนฝาก";
  const revealed = mine && contactRevealed(task.status);
  const open = task.status === "open" && !task.antId;
  const gone = !open && !mine;
  // เงินที่ฉันได้จริง: ตลาด = ค่าหิ้วอย่างเดียว (ค่าของระบบโอนให้ผู้ขาย) · งานหิ้ว = ค่าหิ้ว + ค่าของที่สำรองจ่ายคืน
  const payout = market ? task.fee : task.total;
  const reimburse = errand && !market ? task.itemsTotal : 0;

  if (gone)
    return (
      <>
        <TopBar title={task.title} backHref="/freelance/jobs?tab=campus" />
        <EmptyState
          goose="empty"
          title={task.status === "expired" ? "งานนี้หมดเวลาแล้ว" : "งานนี้มีคนรับไปแล้ว"}
          description="งานที่มีคนรับแล้วหรือคนฝากยกเลิกจะหายจากบอร์ดทันที ลองดูงานอื่นได้เลย"
          action={
            <Button asChild>
              <Link href="/freelance/jobs?tab=campus">ดูงานอื่น</Link>
            </Button>
          }
        />
      </>
    );

  return (
    <>
      <TopBar
        title={shop ? task.items.map((i) => `${i.name} × ${i.qty}`).join(", ") || task.title : task.title}
        subtitle={`${shop ? "ออเดอร์ร้าน" : taskKindLabel(task)} · ${shortRef(task.id)}`}
        backHref={shop ? "/shop/manage" : mine ? "/ant/jobs" : "/freelance/jobs?tab=campus"}
        right={
          mine && task.threadId ? (
            <Button asChild size="sm" variant="secondary" className="relative">
              <Link href={`/chat/${task.threadId}`} aria-label={`แชทกับ${client}${thread?.unread ? ` · ${thread.unread} ข้อความใหม่` : ""}`}>
                <MessageCircle aria-hidden /> แชท
                {thread?.unread ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-3 rounded-full bg-red-600 ring-2 ring-white" /> : null}
              </Link>
            </Button>
          ) : undefined
        }
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <DemoBanner />
        <TaskId id={task.id} />
        <Card tone="orange" className="flex items-center justify-between gap-3 p-4">
          <span className="min-w-0">
            <span className="block text-sm text-ink-soft">
              {task.status === "released"
                ? freelance
                  ? "ค่าจ้างที่ได้รับแล้ว"
                  : shop
                    ? "ยอดขายที่ได้รับแล้ว"
                    : "ค่าหิ้วที่ได้รับแล้ว"
                : freelance
                  ? "ค่าจ้างที่จะได้"
                  : shop
                    ? "ยอดขาย"
                    : task.openPrice
                      ? "ค่าหิ้ว · คนฝากรอข้อเสนอ"
                      : "ค่าหิ้วที่จะได้"}
            </span>
            {task.openPrice ? (
              <span className="block text-2xl font-bold">เสนอราคาได้{task.suggestedFee ? <span className="ml-1 text-sm font-medium text-ink-muted">ทั่วไป ~{baht(task.suggestedFee)}</span> : null}</span>
            ) : (
              <span className="text-3xl font-bold">{baht(freelance || shop ? task.total : task.fee)}</span>
            )}
            {market ? (
              <span className="mt-0.5 block text-xs text-ink-soft">ไม่ต้องสำรองจ่าย · ระบบโอนค่าของ {baht(task.itemsTotal)} ให้ผู้ขายเอง</span>
            ) : reimburse ? (
              <span className="mt-0.5 block text-xs text-ink-soft">สำรองจ่ายค่าของ {baht(reimburse)} · ได้คืนพร้อมค่าหิ้ว (ไม่นับเป็นรายได้)</span>
            ) : shop ? (
              <span className="mt-0.5 block text-xs text-ink-soft">ไม่มีค่าหิ้ว · ลูกค้ามารับเองที่จุดนัดรับของร้าน</span>
            ) : null}
          </span>
          <StatusBadge status={task.status} kind={task.kind} />
        </Card>

        {mine && task.status === "awaiting_payment" ? (
          <Notice tone="warn" title={`รอ${client}ชำระเงินก่อน`}>
            {`${freelance || service ? "ยังไม่ต้องเริ่มทำ" : shop ? "ยังไม่ต้องเตรียมของ" : market ? "ยังไม่ต้องไปรับของ" : "ยังไม่ต้องออกไปซื้อของหรือรับของ"} เมื่อ${client}จ่ายแล้ว (ระบบถือเงินไว้) ปุ่ม “${shop ? "เริ่มเตรียมของ" : "เริ่มงาน"}” จะกดได้`}
          </Notice>
        ) : null}
        {mine && task.status === "paid" ? (
          <Notice tone="info" title={shop ? "ลูกค้าจ่ายแล้ว เตรียมของได้เลย" : `${client}จ่ายแล้ว เริ่มงานได้เลย`}>
            ระบบถือเงินไว้ คุณจะได้รับเมื่อ{client}กด {freelance ? "“อนุมัติงาน”" : "“ได้รับของแล้ว”"}
          </Notice>
        ) : null}
        {freelance ? <FreelanceBrief task={task} /> : null}
        {freelance && mine && task.status === "in_progress" ? <DeliverWorkCard task={task} /> : null}
        {freelance ? <DeliveryHistory task={task} /> : null}
        {mine && receiptDue ? <ReceiptCard task={task} /> : null}
        {mine && !freelance && !shop && task.receipt ? <ReceiptDone task={task} /> : null}
        {!freelance && mine && task.status === "in_progress" ? (
          <Card className="flex flex-col gap-3 p-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <PackageCheck className="size-5" aria-hidden /> {shop ? "ส่งของให้ลูกค้า" : service ? "แจ้งทำงานเสร็จ" : "ส่งของ"}
            </h2>
            <p className="text-sm text-ink-soft">
              {shop ? "นัดลูกค้ารับที่จุดนัดรับของร้าน แล้วกด “ส่งของแล้ว” · ลูกค้ากด “ได้รับของแล้ว” ยอดขายเข้ากระเป๋าคุณทันที" : "ส่งของแล้วกดแจ้ง ไม่ต้องใช้รหัส · คนฝากกด “ได้รับของแล้ว” เงินเข้ากระเป๋าคุณทันที"}
            </p>
            {shop || service ? null : (
              <RadioGroup value={handoff} onValueChange={(v) => setHandoff(v === "drop" ? "drop" : "hand")} aria-label="ส่งของแบบไหน">
                <RadioRow id="handoff-hand" value="hand" title="ส่งถึงมือ" description={`เจอ${client}แล้วยื่นของให้ · รูปไม่บังคับ`} />
                <RadioRow id="handoff-drop" value="drop" title="วางไว้ให้" description="หน้าห้อง จุดนัดรับ หรือฝากไว้ · ต้องถ่ายรูปตอนวางเป็นหลักฐาน" />
              </RadioGroup>
            )}
            <PhotoInput
              id="handoff-photo"
              label={handoff === "drop" ? "รูปตอนวางของ" : "รูปตอนส่งของ"}
              optional={handoff !== "drop"}
              value={photo}
              onChange={setPhoto}
              error={photoTried && photoMissing ? "วางของไว้ให้: ถ่ายรูปตอนวางของก่อนแจ้งส่ง" : undefined}
            />
          </Card>
        ) : null}
        {freelance && mine && task.status === "delivered" ? (
          <Notice tone="info" title="ส่งงานแล้ว รอผู้จ้างตรวจ">
            ผู้จ้างกด “อนุมัติงาน” แล้วเงินเข้ากระเป๋าทันที · ถ้าผู้จ้างขอแก้ งานจะกลับมาให้ส่งรอบใหม่
            <span className="mt-2 block">
              <AutoReleaseNote task={task} viewer="runner" />
            </span>
          </Notice>
        ) : null}
        {!freelance && mine && task.status === "delivered" ? (
          <Card className="flex flex-col gap-3 p-4">
            {task.handoffPhoto ? <HandoffPhoto photo={task.handoffPhoto} caption="รูปที่คุณส่ง" /> : null}
            <p className="text-sm text-ink-soft">{`${service ? "แจ้งทำงานเสร็จแล้ว" : "แจ้งส่งของแล้ว"} · รอ${client}กด “ได้รับของแล้ว” แล้ว${shop ? "ยอดขาย" : "เงิน"}จะโอนเข้ากระเป๋า DEMO ทันที`}</p>
            <AutoReleaseNote task={task} viewer="runner" />
          </Card>
        ) : null}
        {mine && task.status === "released" ? (
          <Card tone="grass" className="flex items-center gap-3 p-4">
            <Goose state="success" size={64} decorative />
            <p className="flex-1 text-sm text-ink-soft">
              <span className="block font-bold text-ink">ได้รับเงินแล้ว {baht(payout)}</span>
              {reimburse ? (
                <span className="block">
                  ค่าหิ้ว {baht(task.fee)} + ค่าของคืน {baht(reimburse)}
                </span>
              ) : null}
              {freelance ? "ผู้จ้างอนุมัติงานแล้ว" : shop ? "ลูกค้ารับของแล้ว" : "คนฝากยืนยันรับของแล้ว"} ดูยอดได้ที่กระเป๋า
            </p>
            <Button asChild size="sm" variant="secondary" className="shrink-0">
              <Link href={`/users/${task.requesterId}?review=1`}>
                <Star aria-hidden /> {`รีวิว${client}`}
              </Link>
            </Button>
          </Card>
        ) : null}
        {mine && shop && task.status === "cancelled" ? (
          <Notice tone="info" title="ยกเลิกออเดอร์แล้ว">
            {task.closedReason ?? "คืนเงินลูกค้าเต็มจำนวนแล้ว"}
          </Notice>
        ) : null}

        {requester ? (
          <Card className="flex items-center gap-3 p-4">
            <Avatar name={requester.name} tone={requester.tone} src={requester.avatar} verified={requester.verified} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {requester.name} <span className="font-normal text-ink-muted">· {client}</span>
              </p>
              <RatingStars value={requester.rating} />
              {revealed ? (
                <MaskedContact revealed phone={task.contactPhone} className="mt-1" />
              ) : (
                <p className="mt-1 flex items-center gap-2 text-sm text-ink-muted">
                  <EyeOff className="size-4 shrink-0" aria-hidden />
                  {task.status === "released" ? "งานเสร็จแล้ว · ซ่อนเบอร์และเลขห้องเพื่อความเป็นส่วนตัว" : errand ? "เบอร์และเลขห้องแสดงหลังคนฝากชำระเงิน" : `เบอร์แสดงหลัง${client}ชำระเงิน`}
                </p>
              )}
            </div>
          </Card>
        ) : null}

        <Receipt task={task} viewer="ant" revealed={revealed} />

        {mine ? (
          <Card className="p-4">
            <h2 className="mb-3 text-lg font-bold">สถานะงาน</h2>
            <StatusTracker
              status={task.status}
              timeline={task.timeline}
              kind={task.kind}
              viewer="ant"
              note={shop ? SHOP_STEP[task.status] : market && task.status === "awaiting_payment" ? "รอคนฝากชำระเงินให้ระบบถือไว้ แล้วจึงไปรับของจากผู้ขาย · ไม่ต้องสำรองจ่าย" : undefined}
            />
          </Card>
        ) : null}

        {open ? (
          <Notice tone="info">
            {`กดรับงาน = รับผิดชอบงานนี้ในค่าหิ้ว ${baht(task.fee)} · คนฝากจ่ายเงิน (ระบบถือเงินไว้) หลังมีคนรับงาน${advanceNote(task)} · เบอร์และเลขห้องแสดงหลังคนฝากจ่าย · ถ้ามีเหตุฉุกเฉินถอนตัวได้ งานจะกลับขึ้นบอร์ดให้คนอื่น`}
          </Notice>
        ) : null}

        {mine && shop && canWithdraw(task.status) ? (
          <Button variant="ghost" className="text-red-700" onClick={() => setConfirm("cancel-order")}>
            <Ban aria-hidden /> ยกเลิกออเดอร์ (คืนเงินลูกค้า)
          </Button>
        ) : mine && freelance && ["paid", "in_progress"].includes(task.status) ? (
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" onClick={() => setExtendOpen(true)}>
              ขอเลื่อนส่งงาน
            </Button>
            <Button variant="ghost" size="sm" className="text-red-700" onClick={() => setConfirm("cancel-freelance")}>
              <Ban aria-hidden /> ยกเลิกงาน
            </Button>
          </div>
        ) : mine && errand && canWithdraw(task.status) ? (
          <Button variant="ghost" className="text-red-700" onClick={() => setConfirm("withdraw")}>
            <LogOut aria-hidden /> ยกเลิก / ถอนตัวจากงาน
          </Button>
        ) : null}

        <section aria-labelledby="ant-safety" className="flex flex-col gap-2">
          <h2 id="ant-safety" className="text-sm font-bold text-ink-muted">
            ความปลอดภัย
          </h2>
          <SafetyActions
            taskId={task.id}
            userId={task.requesterId}
            userName={requester?.name}
            onBlock={async () => {
              if ((await block.mutate(task.requesterId)).ok) {
                toast("บล็อกแล้ว", "success");
                router.replace("/ant");
              }
            }}
          />
        </section>

        {/* จำลองคนฝากจ่าย/ได้รับของ = เงินเข้าคนรับงาน → ทั้งสองฝ่ายต้องเป็นบัญชีตัวอย่าง (D-130) */}
        {mine && demoBots(task.requesterId, task.antId) && (task.status === "awaiting_payment" || (freelance ? task.status === "delivered" : canConfirmReceived(task.status))) ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม (บัญชีเดียว)
            </p>
            <Button variant="sky" size="sm" loading={simulate.pending} onClick={() => simulate.mutate(task.id, task.status)}>
              {task.status === "awaiting_payment"
                ? `จำลอง: ${client}ชำระเงิน`
                : freelance
                  ? task.freelance?.milestones?.some((m, i, all) => m.status !== "released" && i < all.length - 1)
                    ? "จำลอง: ผู้จ้างอนุมัติงวดนี้"
                    : "จำลอง: ผู้จ้างกดอนุมัติงาน"
                  : `จำลอง: ${client}กดได้รับของแล้ว`}
            </Button>
          </div>
        ) : null}
      </div>

      {open ? (
        <StickyAction>
          {task.kind === "food" && store && !store.ownerId && !store.isOpen ? (
            <p className="mb-2 text-center text-xs text-red-700">{`ร้านปิดอยู่ตอนนี้ รับงานได้เมื่อร้านเปิด · ${nextOpenLabel(store.openHours) ?? `เปิด ${store.openHours}`}`}</p>
          ) : null}
          <Button size="lg" className="w-full" onClick={() => setConfirm("accept")} disabled={task.kind === "food" && Boolean(store) && !store?.ownerId && !store?.isOpen}>
            รับงานนี้ · {baht(task.fee)}
          </Button>
        </StickyAction>
      ) : mine && (task.status === "awaiting_payment" || task.status === "paid") ? (
        <StickyAction>
          <Button
            size="lg"
            className="w-full"
            disabled={task.status !== "paid"}
            loading={start.pending}
            onClick={async () => {
              if ((await start.mutate(task.id)).ok) toast(shop ? "เริ่มเตรียมของแล้ว" : "เริ่มงานแล้ว", "success");
            }}
          >
            {task.status === "paid" ? (shop ? "เริ่มเตรียมของ" : "เริ่มงาน") : `รอ${client}จ่ายเงิน…`}
          </Button>
        </StickyAction>
      ) : mine && !freelance && task.status === "in_progress" ? (
        <StickyAction>
          <Button
            size="lg"
            variant="grass"
            className="w-full"
            onClick={() => {
              if (receiptDue) {
                toast("ส่งรูปใบเสร็จค่าของก่อนแจ้งส่งของ", "error");
                document.getElementById("receipt-card")?.scrollIntoView({ block: "center", behavior: "smooth" });
                return;
              }
              if (photoMissing) {
                setPhotoTried(true);
                toast("วางของไว้ให้: ถ่ายรูปตอนวางของก่อนแจ้งส่ง", "error");
                document.getElementById("handoff-photo")?.scrollIntoView({ block: "center", behavior: "smooth" });
                return;
              }
              setConfirm("deliver");
            }}
          >
            {service ? "ทำงานเสร็จแล้ว" : "ส่งของแล้ว"}
          </Button>
        </StickyAction>
      ) : null}

      <ConfirmDialog
        open={confirm === "accept"}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title="รับงานนี้และรับผิดชอบจนจบ?"
        description={`งานจะหายจากบอร์ดและเข้ามาอยู่ในงานของคุณ คนฝากจะชำระเงิน (ระบบถือเงินไว้) แล้วคุณจึงเริ่มงาน${advanceNote(task)}`}
        confirmLabel="รับงาน"
        cancelLabel="ยังไม่รับ"
        onConfirm={async () => {
          if (!(await accept.mutate(task.id)).ok) return;
          toast("รับงานแล้ว รอคนฝากชำระเงิน", "success");
        }}
      />
      <ConfirmDialog
        open={confirm === "deliver"}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title={service ? "ทำงานเสร็จแล้วใช่ไหม?" : handoff === "drop" && !shop ? `วางของไว้ให้${client}แล้ว?` : `ส่งของถึงมือ${client}แล้ว?`}
        description={`${client}จะได้รับแจ้งให้ตรวจรับและกด “ได้รับของแล้ว” (อนุมัติ) แล้ว${shop ? "ยอดขาย" : "เงิน"}จะโอนเข้ากระเป๋าคุณทันที · ถ้าไม่ตอบใน ${AUTO_RELEASE_HOURS.campus} ชม. ระบบโอนให้อัตโนมัติ`}
        confirmLabel={service ? "ทำงานเสร็จแล้ว" : "ส่งของแล้ว"}
        cancelLabel="ยังไม่ส่ง"
        onConfirm={async () => {
          if (!(await deliver.mutate(task.id, photo || undefined, shop ? "hand" : handoff)).ok) return;
          toast(`แจ้ง ${client} แล้ว รอ${client}อนุมัติ`, "success");
        }}
      />
      <ConfirmDialog
        open={extendOpen}
        onOpenChange={setExtendOpen}
        tone="primary"
        title="เลื่อนกำหนดส่ง"
        description="มีผลทันที · ผู้จ้างเห็นข้อความในแชทพร้อมเหตุผล และเปิดแจ้งปัญหาได้ถ้าไม่ตกลง · เลื่อนได้ไม่เกิน 2 ครั้ง รวมไม่เกิน 14 วัน"
        confirmLabel="เลื่อนกำหนดส่ง"
        cancelLabel="ไม่เลื่อน"
        onConfirm={async () => {
          if (!(await extend.mutate(task.id, Number(extendDays), extendWhy)).ok) return false;
          toast("เลื่อนกำหนดส่งแล้ว · แจ้งผู้จ้างแล้ว", "success");
          setExtendWhy("");
        }}
      >
        <Field label="เลื่อนกี่วัน" htmlFor="ext-days">
          <Input id="ext-days" inputMode="numeric" value={extendDays} onChange={(e) => setExtendDays(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="เหตุผล" htmlFor="ext-why" className="mt-3">
          <Textarea id="ext-why" value={extendWhy} onChange={(e) => setExtendWhy(e.target.value)} maxLength={200} className="min-h-20" />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "withdraw"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="ยกเลิก / ถอนตัวจากงานนี้?"
        description={`เลือกเหตุผล · ถ้าคนฝากขอให้ยกเลิก งานจะปิด · เหตุผลอื่นงานจะกลับขึ้นบอร์ดให้คนรับงานคนอื่นรับต่อทันที${["paid", "in_progress"].includes(task.status) ? " · เงินที่คนฝากจ่ายจะคืนให้คนฝาก (DEMO)" : ""} · ย้อนกลับไม่ได้`}
        confirmLabel="ยืนยัน"
        cancelLabel="ทำต่อ"
        onConfirm={async () => {
          if (reason === "other" && note.trim().length < 3) {
            toast("บอกเหตุผลสั้น ๆ ก่อนถอนตัว", "error");
            return false;
          }
          if (reason === "requester_asked") {
            // คนฝากขอให้ยกเลิก → ปิดงาน (ไม่กลับขึ้นบอร์ด) คืนเงินเต็มจำนวนถ้าจ่ายแล้ว
            if (!(await runnerCancel.mutate(task.id, note.trim() || undefined)).ok) return false;
            toast("ยกเลิกงานแล้ว", "info");
            router.replace("/ant");
            return;
          }
          if (!(await withdraw.mutate(task.id, reason, note.trim() || undefined)).ok) return false;
          toast("ถอนตัวแล้ว งานกลับขึ้นบอร์ด", "info");
          router.replace(reason === "emergency" || reason === "unsafe" ? `/sos?task=${task.id}` : "/ant");
        }}
      >
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as WithdrawReason)} aria-label="เหตุผล">
          {WITHDRAW_REASONS.map((r) => (
            <RadioRow key={r.key} id={`wd-${r.key}`} value={r.key} title={r.label} description={r.hint} />
          ))}
        </RadioGroup>
        <Field label="รายละเอียด" htmlFor="wd-note" optional={reason !== "other"} className="mt-3">
          <Textarea id="wd-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="min-h-20" />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "cancel-freelance"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="ยกเลิกงานนี้?"
        description={
          releasedMilestones(task) > 0
            ? `งานจะปิด · ผู้จ้างได้คืน ${baht(heldAmount(task))} (ส่วนที่ยังไม่โอน) · งวดที่อนุมัติแล้ว ${baht(releasedMilestones(task))} ยังเป็นของคุณ · ย้อนกลับไม่ได้ ถ้าแค่ต้องการเวลาเพิ่ม ให้ใช้ “ขอเลื่อนส่งงาน”`
            : "งานจะปิดและผู้จ้างได้เงินคืนเต็มจำนวน · ย้อนกลับไม่ได้ ถ้าแค่ต้องการเวลาเพิ่ม ให้ใช้ “ขอเลื่อนส่งงาน”"
        }
        confirmLabel="ยกเลิกงาน"
        cancelLabel="ไม่ยกเลิก"
        onConfirm={async () => {
          const back = heldAmount(task);
          const partial = releasedMilestones(task) > 0;
          if (!(await runnerCancel.mutate(task.id)).ok) return false;
          toast(partial ? `ยกเลิกงานแล้ว คืนผู้จ้าง ${baht(back)}` : "ยกเลิกงานแล้ว คืนเงินผู้จ้างเต็มจำนวน", "info");
          router.replace("/ant/jobs");
        }}
      />
      <ConfirmDialog
        open={confirm === "cancel-order"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="ยกเลิกออเดอร์นี้?"
        description="ลูกค้าได้เงินคืนเต็มจำนวน · ใช้เมื่อของหมดหรือทำไม่ทัน · ย้อนกลับไม่ได้"
        confirmLabel="ยกเลิกออเดอร์"
        cancelLabel="ไม่ยกเลิก"
        onConfirm={async () => {
          if (!(await withdraw.mutate(task.id, "other", note.trim() || undefined)).ok) return false;
          toast("ยกเลิกออเดอร์แล้ว คืนเงินลูกค้าเต็มจำนวน", "info");
          router.replace("/shop/manage");
        }}
      >
        <Field label="แจ้งลูกค้าว่าเพราะอะไร" htmlFor="co-note" optional>
          <Textarea id="co-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="min-h-20" placeholder="เช่น คุกกี้หมดก่อน ขอโทษนะ" />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** ส่งใบเสร็จค่าของ: รูป + ยอดจริง → ระบบคืนส่วนต่างจากงบให้คนฝาก */
function ReceiptCard({ task }: { task: Task }) {
  const [photo, setPhoto] = useState("");
  const [amount, setAmount] = useState("");
  const submit = useMutation(data.submitReceipt);
  const n = Number(amount);
  const valid = Number.isInteger(n) && n >= 1 && n <= task.itemsTotal;
  const refund = valid ? task.itemsTotal - n : 0;
  return (
    <Card id="receipt-card" className="flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <ReceiptText className="size-5" aria-hidden /> ส่งใบเสร็จค่าของ
      </h2>
      <p className="text-sm text-ink-soft">
        ถ่ายใบเสร็จที่จ่ายไป แล้วใส่ยอดจริง · งบที่คนฝากตั้งไว้ {baht(task.itemsTotal)} ถ้าจ่ายน้อยกว่า ระบบคืนส่วนต่างให้คนฝากเอง และคุณได้ค่าของตามใบเสร็จ + ค่าหิ้ว {baht(task.fee)}
      </p>
      <PosterPicker id="receipt-photo" label="รูปใบเสร็จ" required value={photo} onChange={setPhoto} buttonLabel="ถ่าย / เลือกรูปใบเสร็จ" />
      <Field label="ยอดตามใบเสร็จ (บาท)" htmlFor="receipt-amount" hint={`จำนวนเต็มบาท ไม่เกินงบ ${baht(task.itemsTotal)} · เกินงบให้ทักแชทตกลงกับคนฝากก่อน`}>
        <BahtInput id="receipt-amount" value={amount} onChange={setAmount} placeholder="เช่น 45" />
      </Field>
      {valid ? (
        <p className="rounded-xl bg-grass-100 px-3 py-2 text-sm text-ink">
          คุณได้รับ {baht(n + task.fee)} (ค่าของ {baht(n)} + ค่าหิ้ว {baht(task.fee)}){refund > 0 ? ` · คืนคนฝาก ${baht(refund)}` : ""}
        </p>
      ) : null}
      <Button
        disabled={!photo || !valid}
        loading={submit.pending}
        onClick={async () => {
          if ((await submit.mutate(task.id, photo, n)).ok) toast(refund > 0 ? `ส่งใบเสร็จแล้ว · คืนคนฝาก ${baht(refund)}` : "ส่งใบเสร็จแล้ว", "success");
        }}
      >
        ส่งใบเสร็จ
      </Button>
    </Card>
  );
}

function ReceiptDone({ task }: { task: Task }) {
  const r = task.receipt;
  if (!r) return null;
  return (
    <Card className="flex items-center gap-3 p-3">
      <ReceiptPhoto photo={r.photo} className="size-16 shrink-0" />
      <p className="text-sm text-ink-soft">
        <b className="block text-ink">ส่งใบเสร็จแล้ว</b>
        ค่าของจริง {baht(r.amount)} (งบ {baht(r.budget)}){r.refund > 0 ? ` · คืนคนฝาก ${baht(r.refund)}` : ""}
      </p>
    </Card>
  );
}
