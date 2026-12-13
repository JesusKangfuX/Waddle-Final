"use client";

import { usePageTitle } from "@/lib/use-page-title";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import { Ban, EyeOff, FlaskConical, Hourglass, MapPin, MessageCircle, Navigation, PencilLine, Plus, RefreshCw, RotateCcw, Scale, ShieldCheck, UserRoundX } from "lucide-react";
import { nextOpenLabel } from "@/lib/store-hours";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { canConfirmReceived, contactRevealed, reviewable, statusMetaFor, WITHDRAW_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { AutoReleaseNote } from "@/components/ui/auto-release";
import { StarGlyph } from "@/components/ui/task-art";
import { useKickOutOnExpire } from "@/lib/use-kick-out";
import { Goose } from "@/components/goose/goose";
import { useCapabilities } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { SafetyActions } from "@/components/ui/safety-actions";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusTracker } from "@/components/ui/status-tracker";
import { MaskedContact, RatingStars } from "@/components/ui/task-bits";
import { gooseForTask, HandoffPhoto, Receipt, shortRef } from "@/components/ui/task-blocks";
import { TopBar } from "@/components/ui/top-bar";
import { currentMilestone, DeliveryHistory, FreelanceBrief, ReviewWorkCard } from "@/features/freelance/work-blocks";
import { EditTaskSheet, useRepost } from "@/features/tasks/tasks-screen";
import { StepTrack } from "@/components/ui/task-card";
import { cn } from "@/lib/utils";
import { ReorderButton } from "@/features/food/reorder-button";
import { demoBots } from "@/lib/demo-scope";

type Confirm = null | "cancel" | "replace" | "received";

/** ผู้จ้างขอแก้หลังการส่งงานครั้งล่าสุด = ฟรีแลนซ์กำลังแก้งานอยู่ */
function isRevising(task: Task) {
  const f = task.freelance;
  if (task.kind !== "freelance" || task.status !== "in_progress" || !f) return false;
  const lastRevision = f.revisionNotes.at(-1)?.at;
  const lastDelivery = f.deliveries.at(-1)?.at;
  return Boolean(lastRevision && (!lastDelivery || lastRevision > lastDelivery));
}

/**
 * สถานะงานฟรีแลนซ์ที่ละเอียดกว่าป้ายสถานะ (ใช้ทั้งหัวการ์ดและขั้นปัจจุบันในตัวติดตาม)
 * กำลังแก้งานรอบไหน · กำลังทำงวดไหน · ใช้สิทธิ์ขอแก้ครบแล้ว
 */
function freelanceNote(task: Task): string | undefined {
  const f = task.freelance;
  if (task.kind !== "freelance" || !f) return undefined;
  if (isRevising(task)) return `ฟรีแลนซ์กำลังแก้งาน (ครั้งที่ ${f.revisionNotes.length})`;
  if (task.status === "in_progress") {
    const ms = currentMilestone(task);
    if (ms) return `ฟรีแลนซ์กำลังทำงวดที่ ${ms.i + 1}/${ms.total} “${ms.m.title}”`;
  }
  return undefined;
}

const RUNNER_STEP_TONE: Partial<Record<Task["status"], string>> = {
  awaiting_payment: "bg-sun-100 text-sun-700",
  paid: "bg-sky-100 text-sky-700",
  in_progress: "bg-orange-100 text-orange-700",
  delivered: "bg-grass-100 text-grass-700",
  released: "bg-grass-100 text-grass-700",
  disputed: "bg-red-100 text-red-700",
};

/** T2 ติดตามงาน (ฝั่งคนฝาก/ผู้จ้าง) */
export function TrackerScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const antId = task?.antId;
  const gigId = task?.freelance?.gigId;
  const { data: gig } = useQuery(gigId ? `gig:${gigId}` : null, () => data.getGig(gigId ?? ""));
  const foodStoreId = task?.kind === "food" ? task.storeId : undefined;
  const { data: foodStore } = useQuery(foodStoreId ? `store:${foodStoreId}` : null, () => data.getStore(foodStoreId ?? ""));
  usePageTitle(task?.title);
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));
  const storeId = task?.storeId;
  const { data: store } = useQuery(storeId ? `store:${storeId}` : null, () => data.getStore(storeId ?? ""));
  // B-64: ของจากตลาด → ผู้ขาย (รีวิวผู้ขายแยกจากคนรับงาน เมื่อคนอื่นไปรับให้)
  const listingId = task?.listingId;
  const { data: listing } = useQuery(listingId ? `listing:${listingId}` : null, () => data.getListing(listingId ?? ""));
  const marketSellerId = listing?.sellerId ?? [task?.storeId, ...(task?.items.map((i) => i.storeId) ?? [])].find((x) => x?.startsWith("seller:"))?.slice(7);
  const { me } = useCapabilities();
  // ?do=received จากปุ่ม "ได้รับของแล้ว" ในรอคุณทำต่อ → เปิดกล่องยืนยันทันที (ยืนยันก่อนโอนเงินเสมอ)
  const params = useSearchParams();
  const [confirm, setConfirm] = useState<Confirm>(params.get("do") === "received" ? "received" : null);
  const [editing, setEditing] = useState(false);
  const release = useMutation(data.releaseTask);
  const cancel = useMutation(data.cancelTask);
  const replace = useMutation(data.replaceRunner);
  const repost = useRepost();
  // ใส่สถานะงานลงใน key ด้วย — ปุ่มจำลองขั้นถัดไปเป็นปุ่มเดิม (task.id เดิม) ถ้าไม่ใส่ ตัวกันกดซ้ำ 1.5 วิ (B-74) จะกลืนการกดขั้นถัดไปเงียบ ๆ
  const simulate = useMutation(useCallback((id: string, _step: string) => data.simulateNext(id), []));
  const runnerLeaves = useMutation(data.demoRunnerWithdraw);
  const block = useMutation(data.blockUser);
  const { data: users } = useQuery("users", () => data.listUsers());

  useKickOutOnExpire(task?.status, "/tasks?tab=mine&view=unclaimed", "หมดเวลา ไม่มีคนรับงาน — ฝากซ้ำได้จากแท็บหมดเวลา/ยกเลิก");

  if (loading && !task) return <PageSkeleton />;
  if (!task)
    return (
      <>
        <TopBar title="ไม่พบงาน" backHref="/tasks?tab=mine" />
        <EmptyState goose="error" title="ไม่พบงานนี้" description="งานอาจถูกลบ หรือคุณไม่มีสิทธิ์ดู" />
      </>
    );

  const meta = statusMetaFor(task);
  const freelance = task.kind === "freelance";
  const f = task.freelance;
  const runnerWord = freelance ? "ฟรีแลนซ์" : "คนรับงาน";
  const ms = currentMilestone(task);
  const partial = Boolean(ms && !ms.last);
  const note = freelanceNote(task);
  // ขอแก้ได้ไม่จำกัด (D-086)
  const noRevisionsLeft = false;
  const onsite = freelance && f?.mode === "onsite";
  const lastLeft = task.runnerHistory?.at(-1);
  const userName = (uid: string) => users?.find((u) => u.id === uid)?.name ?? "คนรับงาน";
  const revealed = contactRevealed(task.status);
  const mine = Boolean(me && task.requesterId === me.id);
  const hasRunner = Boolean(ant && !["open", "expired"].includes(task.status) && !(task.status === "cancelled" && task.requestId));
  // ยังไม่จ่ายเงิน (รอคนรับ/รอชำระเงิน) ผู้ฝากยกเลิกเองได้เสมอ · จ่ายแล้วต้องผ่านคนรับงานหรือแจ้งปัญหา
  const canCancel = task.status === "open" || task.status === "awaiting_payment";
  // งานฝากที่มีคนรับแล้ว: คนฝากยกเลิกเองไม่ได้ → ทักแชทให้คนรับงานกดยกเลิกให้
  const cancelViaRunner = !freelance && Boolean(task.antId) && ["paid", "in_progress"].includes(task.status);
  // เปลี่ยนคนรับงานได้เฉพาะก่อนจ่าย (D-121 · B-12) · ออเดอร์ร้านนักศึกษา/รอบสั่งรวมเปลี่ยนไม่ได้ (B-97)
  const canReplace = !freelance && task.status === "awaiting_payment" && Boolean(task.antId) && !task.roundId && !store?.ownerId;
  const canEdit = mine && task.status === "open";
  // ตำแหน่งคนรับงาน: งานในมอ (และฟรีแลนซ์นัดเจอ) ระหว่างจ่ายแล้ว → ส่งของ · เปิดไว้เองตอนกำลังมาส่ง
  const canTrack = hasRunner && (!freelance || onsite) && ["paid", "in_progress", "delivered"].includes(task.status);
  // ฟรีแลนซ์: งานไม่ตรงที่ตกลง/ไม่ส่งตามนัด → แจ้งปัญหา (ตอนรอตรวจที่ยังขอแก้ได้ ปุ่มอยู่ในการ์ดตรวจงาน)
  const showProblem = freelance && (task.status === "in_progress" || task.status === "delivered");
  const actions = [canEdit, canReplace, canCancel].filter(Boolean).length;
  const demoLabel: Partial<Record<typeof task.status, string>> = freelance
    ? { paid: "จำลอง: ฟรีแลนซ์เริ่มงาน", in_progress: "จำลอง: ฟรีแลนซ์ส่งงาน" }
    : {
        open: "จำลอง: มีคนกดรับงาน",
        paid: "จำลอง: คนรับงานเริ่มงาน",
        in_progress: "จำลอง: คนรับงานกดส่งของแล้ว",
      };
  // ปุ่มจำลองทำแทนได้เฉพาะคนรับงานที่เป็นบอท (บัญชีตัวอย่าง) — คนรับงานจริงไม่ถูกจำลองแทน (D-130)
  const botRunner = demoBots(task.antId);
  const demoSim = Boolean(demoLabel[task.status]) && botRunner;
  // ออเดอร์ร้านนักศึกษา: คนรับงานคือร้าน ไม่มี "คนรับงานถอนตัว" (B-97)
  const demoLeave = !freelance && ["awaiting_payment", "paid", "in_progress"].includes(task.status) && Boolean(task.antId) && botRunner && !store?.ownerId;

  const doRepost = async (thenEdit: boolean) => {
    if (!(await repost.run(task))) return;
    toast(thenEdit ? "ฝากซ้ำแล้ว · ปรับค่าหิ้วได้เลย" : "ฝากซ้ำแล้ว งานกลับขึ้นบอร์ดรอคนรับ", "success");
    if (thenEdit) setEditing(true);
  };

  return (
    <>
      <TopBar
        title={task.title}
        subtitle={`${taskKindLabel(task)} · ${shortRef(task.id)}`}
        backHref="/tasks?tab=mine"
        right={task.threadId && hasRunner ? <IconButton aria-label={`แชทกับ${runnerWord}`} size="icon-sm" icon={<MessageCircle />} onClick={() => router.push(`/chat/${task.threadId}`)} /> : null}
      />
      <div className="flex flex-col gap-4 px-4 pb-10">
        <DemoBanner />

        <Card tone={task.status === "disputed" ? "red" : ["cancelled", "expired"].includes(task.status) ? "cream" : "orange"} className="flex items-center gap-3 p-4">
          <Goose state={gooseForTask(task)} size={96} decorative context={task.status === "disputed" ? "safety" : "default"} />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold">{meta.label}</p>
            <p className="text-sm text-ink-soft">
              {task.status === "awaiting_payment" && ant
                ? `${ant.name} ${freelance ? "พร้อมเริ่มงาน" : "รับงานแล้ว"} ชำระเงินเพื่อให้เริ่มงาน`
                : task.status === "open" && task.openPrice
                  ? "รอคนรับงานเสนอค่าหิ้ว · เลือกข้อเสนอที่ชอบด้านล่าง ยังไม่ต้องจ่ายเงิน"
                  : task.dispute?.resolution
                    ? "แอดมินตัดสินข้อพิพาทแล้ว · ดูผลด้านล่าง"
                    : (note ?? meta.description)}
            </p>
            {task.status === "open" && task.editedAt ? (
              <span className="mt-1 inline-block rounded-full bg-sun-100 px-2 py-0.5 text-xs font-semibold text-sun-700">แก้ไขแล้ว · คนรับงานเห็นข้อมูลล่าสุด</span>
            ) : null}
            {task.status === "open" && !task.expiresAt && task.kind === "food" ? <p className="mt-2 text-xs text-ink-muted">ออเดอร์ค้างไว้จนกว่าจะมีคนรับ · ไม่ปิดเอง ยกเลิกได้ทุกเมื่อ (ยังไม่เสียเงิน)</p> : null}
            {task.status === "in_progress" && task.readyAt ? <p className="mt-2 text-sm font-semibold text-grass-700">{`ร้านแจ้งว่าของพร้อมแล้ว · ${task.dropoff.label}`}</p> : null}
            {task.status === "open" && task.kind === "food" && foodStore && !foodStore.ownerId && !foodStore.isOpen ? (
              <p className="mt-2 text-xs font-semibold text-red-700">{`ร้านปิดแล้ว — ยกเลิกได้ฟรี หรือรอร้านเปิด ${nextOpenLabel(foodStore.openHours) ?? foodStore.openHours}`}</p>
            ) : null}
            {/* มีแผนที่ตำแหน่งแล้ว เวลาถึงอยู่ในแผนที่ (คำนวณสด) — ไม่แสดงซ้ำที่นี่ */}
            {task.etaMin && !canTrack && ["paid", "in_progress"].includes(task.status) ? <p className="mt-1 text-sm font-semibold text-ink">ถึงประมาณ {task.etaMin} นาที</p> : null}
          </div>
        </Card>

        {/* ผู้รับงาน (D-073): ใคร · อยู่ขั้นไหน · แชท · โทร · ตำแหน่ง */}
        {hasRunner && ant ? (
          <section aria-labelledby="runner-title" className="flex flex-col gap-3 rounded-[22px] bg-white p-4 shadow-soft">
            <div className="flex items-center justify-between">
              <h2 id="runner-title" className="text-sm font-semibold text-ink-muted">
                {freelance ? "ฟรีแลนซ์ที่จ้าง" : "คนรับงานนี้"}
              </h2>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", RUNNER_STEP_TONE[task.status] ?? "bg-cream-deep text-ink-soft")}>{meta.label}</span>
            </div>
            <Link href={`/users/${ant.id}`} className="press flex items-center gap-3 rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
              <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} verified={ant.verified} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold text-ink">{ant.name}</span>
                <span className="flex items-center gap-1.5 text-sm text-ink-muted">
                  <RatingStars value={freelance && gig?.reviews.length ? gig.rating : ant.rating} />
                </span>
                <span className="block truncate text-xs text-ink-muted">
                  {ant.faculty}
                  {ant.year ? ` ปี ${ant.year}` : ""} · {freelance ? `จ้างแล้ว ${gig?.ordersDone ?? ant.antJobsDone} งาน` : `ส่งแล้ว ${ant.antJobsDone} งาน`}
                </span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-orange-700">โปรไฟล์</span>
            </Link>
            {/* ขั้นของงาน: จุดเล็ก ๆ ให้เห็นว่าไปถึงไหนแล้ว */}
            <StepTrack task={task} />
            {freelance && !onsite ? null : task.status === "awaiting_payment" ? (
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <EyeOff className="size-4 shrink-0" aria-hidden />
                เบอร์ติดต่อและตำแหน่งแสดงหลังคุณชำระเงิน
              </p>
            ) : revealed ? (
              <MaskedContact revealed phone="08x-xxx-1234 (ตัวอย่าง)" />
            ) : null}
            <div className={cn("grid gap-2", canTrack ? "grid-cols-2" : "grid-cols-1")}>
              {task.threadId ? (
                <Button size="sm" variant="secondary" onClick={() => router.push(`/chat/${task.threadId}`)}>
                  <MessageCircle aria-hidden /> แชทกับ{ant.name}
                </Button>
              ) : null}
              {canTrack ? (
                <Button size="sm" variant="sky" onClick={() => router.push(`/tasks/${task.id}/track`)}>
                  <Navigation aria-hidden /> ดูตำแหน่งคนรับงาน
                </Button>
              ) : null}
            </div>
          </section>
        ) : null}

        {onsite && f && ["awaiting_payment", "paid", "in_progress", "delivered"].includes(task.status) ? (
          <Card tone="sky" className="flex items-start gap-3 p-4">
            <MapPin className="mt-0.5 size-5 shrink-0 text-sky-700" aria-hidden />
            <div className="min-w-0 flex-1 text-sm text-ink-soft">
              <p className="font-semibold text-ink">นัดเจอ · {f.when ?? "นัดวันเวลาในแชท"}</p>
              <p>{f.place ?? "สถานที่ตกลงกันในแชท"}</p>
              <p className="mt-1 flex items-start gap-1.5 text-xs">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-grass-700" aria-hidden />
                นัดในที่สาธารณะ บอกเพื่อนก่อนไป มีอะไรกด SOS ได้ทันที
              </p>
            </div>
          </Card>
        ) : null}

        {task.status === "open" && lastLeft ? (
          <Card tone="sky" className="flex items-start gap-3 p-4 text-sm text-ink-soft">
            <UserRoundX className="mt-0.5 size-5 shrink-0 text-sky-700" aria-hidden />
            <p>
              <span className="block font-semibold text-ink">
                {lastLeft.reason === "unpaid" ? "ไม่ได้ชำระเงินภายใน 15 นาที" : lastLeft.by === "ant" ? `${userName(lastLeft.antId)} ถอนตัวจากงานนี้` : `เปลี่ยนคนรับงานแทน${userName(lastLeft.antId)}แล้ว`}
              </span>
              {lastLeft.reason === "unpaid"
                ? `ระบบปล่อยงานคืนจาก${userName(lastLeft.antId)}อัตโนมัติ`
                : lastLeft.by === "ant"
                  ? (WITHDRAW_REASONS.find((r) => r.key === lastLeft.reason)?.label ?? "")
                  : "ตามที่คุณขอ"}{" "}
              · งานกลับขึ้นบอร์ดแล้ว รอคนรับงานคนใหม่รับงาน ถ้าจ่ายไปแล้วระบบคืนเงินให้ (DEMO)
            </p>
          </Card>
        ) : null}

        {/* การกระทำหลักตามสถานะ */}
        {task.status === "awaiting_payment" ? (
          <Button asChild size="lg">
            <Link href={`/checkout?task=${task.id}`}>ชำระเงิน (DEMO) · {baht(task.total)}</Link>
          </Button>
        ) : null}
        {task.status === "awaiting_payment" && !freelance && task.kind !== "market" && !task.requestId && !task.listingId && !store?.ownerId ? (
          <p className="-mt-2 text-center text-xs text-ink-muted">ชำระภายใน 15 นาทีหลังมีคนรับงาน ไม่อย่างนั้นงานจะกลับขึ้นบอร์ดให้คนอื่นรับ</p>
        ) : null}
        {task.status === "paid" ? <p className="rounded-xl bg-sky-100 px-4 py-3 text-sm text-sky-700">{`จ่ายแล้ว ระบบถือเงินไว้ · รอ${runnerWord}เริ่มงาน`}</p> : null}
        {freelance && task.status === "delivered" ? <ReviewWorkCard task={task} onApprove={() => setConfirm("received")} /> : null}
        {freelance && task.status === "delivered" ? <AutoReleaseNote task={task} viewer="client" /> : null}
        {freelance && task.status === "in_progress" ? (
          <p className="rounded-xl bg-orange-50 px-4 py-3 text-sm text-ink-soft">
            {isRevising(task) ? "กำลังแก้ตามที่คุณขอ (ดูใน “ส่งงานและขอแก้”) · ส่งงานรอบใหม่แล้วจะมีแจ้งเตือน" : (note ?? "ฟรีแลนซ์กำลังทำงาน")}
            {" · "}
            {onsite ? `เจอกันตามนัด${f?.when ? ` ${f.when}` : ""} เสร็จแล้วฟรีแลนซ์จะส่งงานในแอปให้อนุมัติ` : `ส่งงานภายใน ${f?.days ?? "-"} วัน`} · คุยรายละเอียดเพิ่มในแชทได้
          </p>
        ) : null}
        {showProblem && !(task.status === "delivered" && noRevisionsLeft) ? (
          <Button asChild variant="ghost" size="sm">
            <Link href={`/tasks/${task.id}/dispute`}>
              <Scale aria-hidden /> งานมีปัญหา / ไม่ตรงที่ตกลง
            </Link>
          </Button>
        ) : null}
        {freelance ? <FreelanceBrief task={task} /> : null}
        {freelance ? <DeliveryHistory task={task} hideLatest={task.status === "delivered"} /> : null}
        {!freelance && canConfirmReceived(task.status) ? (
          <Card className="flex flex-col gap-3 p-4">
            {task.handoffPhoto ? <HandoffPhoto photo={task.handoffPhoto} /> : null}
            <p className="text-sm text-ink-soft">{task.handoff === "drop" ? "คนรับงานวางของไว้ให้แล้ว (ดูรูปด้านบน)" : "คนรับงานกด “ส่งของแล้ว”"} · ได้ของครบแล้วกดปุ่มด้านล่างเพื่ออนุมัติ ระบบจะโอนเงินให้คนรับงานทันที</p>
            <AutoReleaseNote task={task} viewer="client" />
            <Button size="lg" onClick={() => setConfirm("received")}>
              ได้รับของแล้ว
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/tasks/${task.id}/dispute`}>
                <Scale aria-hidden /> ของไม่ครบหรือมีปัญหา
              </Link>
            </Button>
          </Card>
        ) : null}
        {reviewable(task) && mine ? (
          task.review ? (
            <Card className="flex flex-col gap-1 p-4">
              <p className="text-sm text-ink-muted">รีวิวของคุณ</p>
              <RatingStars value={task.review.rating} size="md" />
              {task.review.comment ? <p className="text-ink">{task.review.comment}</p> : null}
              {task.storeReview ? (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-soft">
                  รีวิวร้าน <RatingStars value={task.storeReview.rating} />
                </p>
              ) : task.storeId && mine && task.fee > 0 ? (
                <Button asChild size="sm" variant="soft" className="mt-2">
                  <Link href={`/tasks/${task.id}/review`}>
                    <StarGlyph className="text-[16px]" /> รีวิวร้าน
                  </Link>
                </Button>
              ) : null}
            </Card>
          ) : task.antId ? (
            <Button asChild size="lg">
              <Link href={`/tasks/${task.id}/review`}>
                <StarGlyph className="text-[18px]" /> {`รีวิว${runnerWord}`}
              </Link>
            </Button>
          ) : null
        ) : null}
        {reviewable(task) && mine && marketSellerId && marketSellerId !== task.antId ? (
          <Button asChild variant="secondary">
            <Link href={`/users/${marketSellerId}?review=1`}>
              <StarGlyph className="text-[16px]" /> รีวิวผู้ขาย
            </Link>
          </Button>
        ) : null}
        {mine ? <ReorderButton task={task} /> : null}
        {/* B-64: จบงานแล้วจ้างฟรีแลนซ์คนเดิมอีกครั้งได้ */}
        {mine && task.status === "released" && task.kind === "freelance" && task.freelance?.gigId ? (
          <Button asChild variant="secondary" size="lg">
            <Link href={`/freelance/${task.freelance.gigId}`}>
              <RotateCcw aria-hidden /> จ้างอีกครั้ง
            </Link>
          </Button>
        ) : null}
        {task.status === "disputed" && task.dispute ? (
          <Card tone="red" className="p-4 text-sm text-ink-soft">
            <p className="font-bold text-ink">แจ้งปัญหาเมื่อ {clock(task.dispute.openedAt)}</p>
            <p>{task.dispute.detail}</p>
            <p className="mt-1">แอดมินจะดูประวัติแชทแล้วแจ้งผลการตัดสินในแชท ระบบยังถือเงินไว้จนกว่าจะตัดสิน</p>
          </Card>
        ) : null}
        {task.dispute?.resolution ? (
          <Card className="p-4 text-sm text-ink-soft">
            <p className="font-bold text-ink">แอดมินตัดสินข้อพิพาทแล้ว</p>
            <p>
              {task.dispute.resolution === "split"
                ? (task.closedReason?.replace(/ \(DEMO\)$/, "") ?? `คืนคนฝาก ${baht(task.dispute.refundAmount ?? 0)} · ที่เหลือโอนให้${runnerWord}`)
                : task.dispute.resolution === "refund_user"
                  ? "คืนเงินคนฝาก"
                  : `โอนเงินให้${runnerWord}`}{" "}
              (DEMO)
            </p>
            {task.dispute.note ? <p className="mt-1">เหตุผล: {task.dispute.note}</p> : null}
          </Card>
        ) : null}
        {task.status === "expired" || (task.status === "cancelled" && !task.requestId && task.kind !== "freelance") ? (
          <Card className="flex flex-col items-center gap-2 p-5 text-center">
            <Hourglass className="size-8 text-ink-muted" aria-hidden />
            <p className="font-semibold">{task.status === "expired" ? "ไม่มีคนรับงานภายในเวลาที่กำหนด" : "ยกเลิกงานนี้แล้ว"}</p>
            <p className="text-sm text-ink-muted">
              {task.status === "expired" ? "งานถูกนำออกจากบอร์ดแล้ว ไม่มีการเก็บเงิน · ฝากซ้ำด้วยข้อมูลเดิม หรือเพิ่มค่าหิ้วให้คนสนใจมากขึ้น" : "ฝากซ้ำด้วยข้อมูลเดิมได้เลย หรือเพิ่มค่าหิ้วก่อนฝาก"}
            </p>
            {mine ? (
              <div className="mt-2 grid w-full grid-cols-2 gap-2">
                <Button loading={repost.pending} onClick={() => doRepost(false)}>
                  <RefreshCw aria-hidden /> ฝากซ้ำ
                </Button>
                <Button variant="soft" loading={repost.pending} onClick={() => doRepost(true)}>
                  <Plus aria-hidden /> เพิ่มค่าหิ้วแล้วฝากซ้ำ
                </Button>
              </div>
            ) : null}
          </Card>
        ) : null}
        {task.status === "cancelled" && task.requestId && task.closedReason?.includes("กลับขึ้นบอร์ด") ? (
          <Card tone="sky" className="flex items-center gap-3 p-4">
            <UserRoundX className="size-6 shrink-0 text-sky-700" aria-hidden />
            <p className="flex-1 text-sm text-ink-soft">{task.closedReason} · รอข้อเสนอจากคนรับงานคนใหม่ได้เลย</p>
            <Button asChild size="sm">
              <Link href={`/request/${task.requestId}`}>ไปที่คำขอ</Link>
            </Button>
          </Card>
        ) : null}

        {cancelViaRunner ? (
          <Card tone="sun" className="flex items-center gap-3 p-4">
            <Ban className="size-6 shrink-0 text-sun-700" aria-hidden />
            <p className="flex-1 text-sm text-ink-soft">
              <b className="block text-ink">จ่ายเงินแล้ว ยกเลิกเองไม่ได้</b>
              {/* R-24: จ่ายแล้วเปลี่ยนคนเองไม่ได้ (B-12) → ทางออกคือแจ้งปัญหาให้แอดมินตัดสินคืนเงิน */}
              {task.status === "awaiting_payment"
                ? `ทักแชทบอก${runnerWord}ให้กดยกเลิกงานให้`
                : `ทักแชทให้${runnerWord}กดยกเลิก · ติดต่อไม่ได้หรือหายเงียบ กด “แจ้งปัญหา” ทีมงานตรวจแล้วคืนเงินให้ (ระบบถือเงินไว้)`}
            </p>
            <div className="flex shrink-0 flex-col gap-2">
              {task.threadId ? (
                <Button size="sm" variant="secondary" onClick={() => router.push(`/chat/${task.threadId}`)}>
                  ทักแชท
                </Button>
              ) : null}
              {mine && task.status !== "awaiting_payment" ? (
                <Button size="sm" variant="secondary" onClick={() => router.push(`/tasks/${task.id}/dispute`)}>
                  <Scale aria-hidden /> แจ้งปัญหา
                </Button>
              ) : null}
            </div>
          </Card>
        ) : null}

        {actions ? (
          <div className="grid grid-cols-2 gap-3">
            {canEdit ? (
              <Button variant="soft" size="sm" className={actions === 1 ? "col-span-2" : undefined} onClick={() => setEditing(true)}>
                <PencilLine aria-hidden /> แก้ไขข้อมูล
              </Button>
            ) : null}
            {canReplace ? (
              <Button variant="secondary" size="sm" className={actions === 1 ? "col-span-2" : undefined} onClick={() => setConfirm("replace")}>
                เปลี่ยนคนรับงาน
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="danger" size="sm" className={actions === 1 ? "col-span-2" : undefined} onClick={() => setConfirm("cancel")}>
                ยกเลิกงาน
              </Button>
            ) : null}
          </div>
        ) : null}

        <Card className="p-4">
          <h2 className="mb-3 text-lg font-bold">สถานะงาน</h2>
          <StatusTracker status={task.status} timeline={task.timeline} kind={task.kind} note={note} />
        </Card>

        <Receipt task={task} revealed />

        {hasRunner ? (
          <section aria-labelledby="safety-title" className="flex flex-col gap-2">
            <h2 id="safety-title" className="text-sm font-bold text-ink-muted">
              ความปลอดภัย
            </h2>
            <SafetyActions
              taskId={task.id}
              userId={task.antId}
              userName={ant?.name}
              onBlock={async () => {
                if (!task.antId) return;
                if ((await block.mutate(task.antId)).ok) toast(`บล็อก${ant?.name ?? "ผู้ใช้"}แล้ว`, "success");
              }}
            />
          </section>
        ) : null}

        {/* B-137: ไม่มีปุ่ม "จำลอง: หมดเวลาทันที" แล้ว — งานรอคนรับไม่หมดอายุเอง (D-121) */}
        {demoSim || demoLeave ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม (บัญชีเดียวเล่นได้ทั้งสองฝั่ง)
            </p>
            {demoSim ? (
              <Button variant="sky" size="sm" loading={simulate.pending} onClick={() => simulate.mutate(task.id, task.status)}>
                {demoLabel[task.status]}
              </Button>
            ) : null}
            {demoLeave ? (
              <Button variant="secondary" size="sm" loading={runnerLeaves.pending} onClick={() => runnerLeaves.mutate(task.id)}>
                จำลอง: คนรับงานมีเหตุฉุกเฉิน ถอนตัว
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirm === "cancel"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={freelance ? "ยกเลิกการจ้างงานนี้จริงไหม?" : "ยกเลิกงานนี้จริงไหม?"}
        description={
          task.status === "paid"
            ? `${runnerWord}ยังไม่เริ่มงาน เงินที่ระบบถือไว้จะคืนเต็มจำนวน (DEMO) · ยกเลิกแล้วย้อนกลับไม่ได้`
            : task.status === "awaiting_payment"
              ? freelance
                ? "ตกลงจ้างแล้วแต่ยังไม่ได้จ่ายเงิน งานจะปิดทันที ไม่มีการเก็บเงิน · ย้อนกลับไม่ได้"
                : "มีคนรับงานไว้แล้วแต่คุณยังไม่ได้จ่ายเงิน งานจะปิดทันที · ย้อนกลับไม่ได้"
              : "งานจะหายจากบอร์ดทันที ยังไม่มีการเก็บเงิน · ย้อนกลับไม่ได้"
        }
        confirmLabel={freelance ? "ยกเลิกการจ้าง" : "ยกเลิกงาน"}
        cancelLabel="ไม่ยกเลิก"
        onConfirm={async () => {
          if ((await cancel.mutate(task.id)).ok) toast(freelance ? "ยกเลิกการจ้างแล้ว" : "ยกเลิกงานแล้ว", "info");
        }}
      />
      <ConfirmDialog
        open={confirm === "replace"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`เปลี่ยนคนรับงานแทน${ant?.name ?? "คนรับงาน"}?`}
        description={
          task.requestId
            ? "งานนี้จะปิด แล้วคำขอกลับขึ้นบอร์ดให้คนรับงานคนอื่นเสนอราคาใหม่" + (task.status === "paid" ? " · คืนเงินที่จ่ายแล้ว (DEMO)" : "")
            : "งานจะกลับขึ้นบอร์ดให้คนรับงานคนอื่นรับต่อ" + (task.status === "paid" ? " · คืนเงินที่จ่ายแล้ว (DEMO) แล้วจ่ายใหม่เมื่อมีคนรับ" : "")
        }
        confirmLabel="เปลี่ยนคนรับงาน"
        onConfirm={async () => {
          if ((await replace.mutate(task.id)).ok) toast("งานกลับขึ้นบอร์ดแล้ว รอคนใหม่รับงาน", "success");
        }}
      />
      <ConfirmDialog
        open={confirm === "received" && (task.status === "delivered" || (!freelance && canConfirmReceived(task.status)))}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title={partial && ms ? `อนุมัติงวดที่ ${ms.i + 1} “${ms.m.title}”?` : freelance ? "อนุมัติงานนี้?" : "ได้รับของครบแล้วใช่ไหม?"}
        description={
          partial && ms
            ? `ระบบโอนเฉพาะงวดนี้ ${baht(ms.m.amount)} ให้${ant?.name ?? "ฟรีแลนซ์"} (DEMO) ส่วนที่เหลือระบบยังถือไว้จนงวดถัดไป · โอนแล้วย้อนกลับไม่ได้`
            : freelance
              ? `ระบบจะโอน${f?.milestones ? "งวดสุดท้าย" : ""} ${baht(ms ? ms.m.amount : task.total)} ให้${ant?.name ?? "ฟรีแลนซ์"} ทันที (DEMO) · โอนแล้วย้อนกลับไม่ได้ ${
                  noRevisionsLeft ? "ถ้างานไม่ตรงที่ตกลง ให้กด “แจ้งปัญหา” แทน" : "ถ้ายังไม่ตรงใจให้กด “ขอแก้” แทน"
                }`
              : `ระบบจะโอน ${baht(task.total)} ให้${ant?.name ?? "คนรับงาน"} ทันที (DEMO) · โอนแล้วย้อนกลับไม่ได้ ถ้าของไม่ครบให้กด “มีปัญหา” แทน`
        }
        confirmLabel={freelance ? "อนุมัติ โอนเงิน" : "ได้รับแล้ว โอนเงิน"}
        cancelLabel="ยังก่อน"
        onConfirm={async () => {
          if (!(await release.mutate(task.id)).ok) return false;
          if (partial && ms) {
            toast(`โอนงวดที่ ${ms.i + 1} ให้ฟรีแลนซ์แล้ว (DEMO) · ฟรีแลนซ์ทำงวดถัดไปต่อ`, "success");
            return;
          }
          toast(`โอนเงินให้${runnerWord}แล้ว (DEMO) ขอบคุณที่ใช้ Waddle`, "success");
          router.push(`/tasks/${task.id}/review`);
        }}
      />
      {editing ? <EditTaskSheet key={`edit-${task.id}`} task={task} onClose={() => setEditing(false)} /> : null}
    </>
  );
}
