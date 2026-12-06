"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { FlaskConical, Hourglass, MessageCircle, RefreshCw, Scale, Star, UserRoundX } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, clock } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { canConfirmReceived, contactRevealed, TASK_STATUS_META, WAIT_MINUTES, WITHDRAW_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { useKickOutOnExpire } from "@/lib/use-kick-out";
import { Goose } from "@/components/goose/goose";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { ExpiryChip } from "@/components/ui/expiry-chip";
import { SafetyActions } from "@/components/ui/safety-actions";
import { PageSkeleton } from "@/components/ui/skeleton";
import { StatusTracker } from "@/components/ui/status-tracker";
import { MaskedContact, RatingStars } from "@/components/ui/task-bits";
import { gooseForTask, HandoffPhoto, Receipt, shortRef } from "@/components/ui/task-blocks";
import { TopBar } from "@/components/ui/top-bar";

type Confirm = null | "cancel" | "replace" | "received";

/** T2 ติดตามงาน (ฝั่งผู้ฝาก) */
export function TrackerScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const antId = task?.antId;
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));
  const [confirm, setConfirm] = useState<Confirm>(null);
  const release = useMutation(data.releaseTask);
  const cancel = useMutation(data.cancelTask);
  const replace = useMutation(data.replaceRunner);
  const repost = useMutation(data.repostTask);
  const simulate = useMutation(data.simulateNext);
  const expire = useMutation(data.demoExpire);
  const runnerLeaves = useMutation(data.demoRunnerWithdraw);
  const block = useMutation(data.blockUser);
  const { data: users } = useQuery("users", () => data.listUsers());

  useKickOutOnExpire(task?.status, "/tasks?tab=mine", "หมดเวลา ไม่มีคนรับงาน — งานถูกนำออกจากบอร์ดแล้ว");

  if (loading && !task) return <PageSkeleton />;
  if (!task)
    return (
      <>
        <TopBar title="ไม่พบงาน" backHref="/tasks?tab=mine" />
        <EmptyState goose="error" title="ไม่พบงานนี้" description="งานอาจถูกลบ หรือคุณไม่มีสิทธิ์ดู" />
      </>
    );

  const meta = TASK_STATUS_META[task.status];
  const lastLeft = task.runnerHistory?.at(-1);
  const userName = (uid: string) => users?.find((u) => u.id === uid)?.name ?? "มด";
  const revealed = contactRevealed(task.status);
  const hasRunner = Boolean(ant && !["open", "expired"].includes(task.status) && !(task.status === "cancelled" && task.requestId));
  const canCancel = ["open", "awaiting_payment", "paid"].includes(task.status);
  const canReplace = ["awaiting_payment", "paid"].includes(task.status) && Boolean(task.antId);
  const demoLabel: Partial<Record<typeof task.status, string>> = {
    open: "จำลอง: มีมดกดรับงาน",
    paid: "จำลอง: มดเริ่มงาน",
    in_progress: "จำลอง: มดแจ้งว่าส่งของแล้ว",
  };

  return (
    <>
      <TopBar
        title={task.title}
        subtitle={`${taskKindLabel(task)} · ${shortRef(task.id)}`}
        backHref="/tasks?tab=mine"
        right={
          task.threadId && hasRunner ? (
            <IconButton aria-label="แชทกับมด" size="icon-sm" icon={<MessageCircle />} onClick={() => router.push(`/chat/${task.threadId}`)} />
          ) : null
        }
      />
      <div className="flex flex-col gap-4 px-4 pb-10">
        <DemoBanner />

        <Card
          tone={task.status === "disputed" ? "red" : ["cancelled", "expired"].includes(task.status) ? "cream" : "orange"}
          className="flex items-center gap-3 p-4"
        >
          <Goose state={gooseForTask(task)} size={96} decorative context={task.status === "disputed" ? "safety" : "default"} />
          <div className="min-w-0 flex-1">
            <p className="text-xl font-bold">{meta.label}</p>
            <p className="text-sm text-ink-soft">
              {task.status === "awaiting_payment" && ant ? `${ant.name} รับงานแล้ว ชำระเงินเพื่อให้เริ่มงาน` : meta.description}
            </p>
            {task.status === "open" && task.expiresAt ? (
              <div className="mt-2 flex flex-col gap-1">
                <ExpiryChip expiresAt={task.expiresAt} prefix="ปิดเองใน" className="w-fit text-sm" />
                <span className="text-xs text-ink-muted">ถ้าไม่มีใครรับภายใน {WAIT_MINUTES[task.kind]} นาที งานจะหายจากบอร์ดเอง</span>
              </div>
            ) : null}
            {task.etaMin && ["paid", "in_progress"].includes(task.status) ? (
              <p className="mt-1 text-sm font-semibold text-ink">ถึงประมาณ {task.etaMin} นาที</p>
            ) : null}
          </div>
        </Card>

        {task.status === "open" && lastLeft ? (
          <Card tone="sky" className="flex items-start gap-3 p-4 text-sm text-ink-soft">
            <UserRoundX className="mt-0.5 size-5 shrink-0 text-sky-700" aria-hidden />
            <p>
              <span className="block font-semibold text-ink">
                {lastLeft.by === "ant" ? `${userName(lastLeft.antId)} ถอนตัวจากงานนี้` : `เปลี่ยนคนรับงานแทน${userName(lastLeft.antId)}แล้ว`}
              </span>
              {lastLeft.by === "ant" ? WITHDRAW_REASONS.find((r) => r.key === lastLeft.reason)?.label ?? "" : "ตามที่คุณขอ"} · งานกลับขึ้นบอร์ดแล้ว
              รอมดคนใหม่รับงาน ถ้าจ่ายไปแล้วระบบคืนเงินให้ (DEMO)
            </p>
          </Card>
        ) : null}

        {/* การกระทำหลักตามสถานะ */}
        {task.status === "awaiting_payment" ? (
          <Button asChild size="lg">
            <Link href={`/checkout?task=${task.id}`}>ชำระเงิน (DEMO) · {baht(task.total)}</Link>
          </Button>
        ) : null}
        {task.status === "paid" ? (
          <p className="rounded-xl bg-sky-100 px-4 py-3 text-sm text-sky-700">จ่ายแล้ว เงินพักกลางไว้ · รอมดเริ่มงาน</p>
        ) : null}
        {canConfirmReceived(task.status) ? (
          <Card className="flex flex-col gap-3 p-4">
            {task.status === "delivered" ? <HandoffPhoto /> : null}
            <p className="text-sm text-ink-soft">
              {task.status === "delivered" ? "มดแจ้งว่าส่งของแล้ว" : "มดกำลังทำงาน"} · ได้ของครบแล้วกดปุ่มด้านล่าง ระบบจะโอนเงินให้มดทันที
            </p>
            <Button size="lg" onClick={() => setConfirm("received")}>
              ได้รับของแล้ว · โอนเงินให้มด
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/tasks/${task.id}/dispute`}>
                <Scale aria-hidden /> ของไม่ครบหรือมีปัญหา
              </Link>
            </Button>
          </Card>
        ) : null}
        {task.status === "released" ? (
          task.review ? (
            <Card className="flex flex-col gap-1 p-4">
              <p className="text-sm text-ink-muted">รีวิวของคุณ</p>
              <RatingStars value={task.review.rating} size="md" />
              {task.review.comment ? <p className="text-ink">{task.review.comment}</p> : null}
            </Card>
          ) : task.antId ? (
            <Button asChild size="lg">
              <Link href={`/tasks/${task.id}/review`}>
                <Star aria-hidden /> รีวิวมด
              </Link>
            </Button>
          ) : null
        ) : null}
        {task.status === "disputed" && task.dispute ? (
          <Card tone="red" className="p-4 text-sm text-ink-soft">
            <p className="font-bold text-ink">ข้อพิพาทเปิดเมื่อ {clock(task.dispute.openedAt)}</p>
            <p>{task.dispute.detail}</p>
            <p className="mt-1">แอดมินจะติดต่อกลับในแชท เงินยังพักกลางจนกว่าจะตัดสิน</p>
          </Card>
        ) : null}
        {task.status === "expired" ? (
          <Card className="flex flex-col items-center gap-2 p-5 text-center">
            <Hourglass className="size-8 text-ink-muted" aria-hidden />
            <p className="font-semibold">ไม่มีคนรับงานภายในเวลาที่กำหนด</p>
            <p className="text-sm text-ink-muted">งานถูกนำออกจากบอร์ดแล้ว ไม่มีการเก็บเงิน · เพิ่มค่าหิ้วหรือโพสต์ใหม่ช่วงที่คนเยอะกว่านี้</p>
            <Button
              className="mt-2 w-full"
              loading={repost.pending}
              onClick={async () => {
                if ((await repost.mutate(task.id)).ok) toast("โพสต์อีกครั้งแล้ว รอคนรับงาน", "success");
              }}
            >
              <RefreshCw aria-hidden /> โพสต์อีกครั้ง
            </Button>
          </Card>
        ) : null}
        {task.status === "cancelled" && task.requestId && task.closedReason?.includes("กลับขึ้นบอร์ด") ? (
          <Card tone="sky" className="flex items-center gap-3 p-4">
            <UserRoundX className="size-6 shrink-0 text-sky-700" aria-hidden />
            <p className="flex-1 text-sm text-ink-soft">{task.closedReason} · รอข้อเสนอจากมดคนใหม่ได้เลย</p>
            <Button asChild size="sm">
              <Link href={`/request/${task.requestId}`}>ไปที่คำขอ</Link>
            </Button>
          </Card>
        ) : null}

        {hasRunner && ant ? (
          <Card className="flex items-center gap-3 p-4">
            <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} verified={ant.verified} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {ant.name} <span className="font-normal text-ink-muted">· มดที่รับงานนี้</span>
              </p>
              <p className="flex items-center gap-2 text-sm text-ink-muted">
                <RatingStars value={ant.rating} /> ส่งแล้ว {ant.antJobsDone} งาน
              </p>
              <MaskedContact revealed={revealed} phone="08x-xxx-1234 (ตัวอย่าง)" className="mt-1" />
            </div>
            <Button asChild variant="secondary" size="sm">
              <Link href={`/users/${ant.id}`}>โปรไฟล์</Link>
            </Button>
          </Card>
        ) : null}

        {canCancel || canReplace ? (
          <div className="grid grid-cols-2 gap-3">
            {canReplace ? (
              <Button variant="secondary" size="sm" onClick={() => setConfirm("replace")}>
                เปลี่ยนคนรับงาน
              </Button>
            ) : null}
            {canCancel ? (
              <Button variant="secondary" size="sm" className={canReplace ? undefined : "col-span-2"} onClick={() => setConfirm("cancel")}>
                ยกเลิกงาน
              </Button>
            ) : null}
          </div>
        ) : null}

        <Card className="p-4">
          <h2 className="mb-3 text-lg font-bold">สถานะงาน</h2>
          <StatusTracker status={task.status} timeline={task.timeline} />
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

        {demoLabel[task.status] || ["awaiting_payment", "paid", "in_progress"].includes(task.status) ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม (บัญชีเดียวเล่นได้ทั้งสองฝั่ง)
            </p>
            {demoLabel[task.status] ? (
              <Button variant="sky" size="sm" loading={simulate.pending} onClick={() => simulate.mutate(task.id)}>
                {demoLabel[task.status]}
              </Button>
            ) : null}
            {task.status === "open" ? (
              <Button variant="secondary" size="sm" loading={expire.pending} onClick={() => expire.mutate({ type: "task", id: task.id })}>
                จำลอง: หมดเวลาทันที
              </Button>
            ) : null}
            {["awaiting_payment", "paid", "in_progress"].includes(task.status) ? (
              <Button variant="secondary" size="sm" loading={runnerLeaves.pending} onClick={() => runnerLeaves.mutate(task.id)}>
                จำลอง: มดมีเหตุฉุกเฉิน ถอนตัว
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirm === "cancel"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="ยกเลิกงานนี้จริงไหม?"
        description={
          task.status === "paid"
            ? "มดยังไม่เริ่มงาน เงินพักกลางจะคืนเต็มจำนวน (DEMO) · ยกเลิกแล้วย้อนกลับไม่ได้"
            : task.status === "awaiting_payment"
              ? "มดรับงานไว้แล้วแต่ยังไม่ได้จ่ายเงิน งานจะปิดทันที · ย้อนกลับไม่ได้"
              : "งานจะหายจากบอร์ดทันที ยังไม่มีการเก็บเงิน · ย้อนกลับไม่ได้"
        }
        confirmLabel="ยกเลิกงาน"
        cancelLabel="ไม่ยกเลิก"
        onConfirm={async () => {
          if ((await cancel.mutate(task.id)).ok) toast("ยกเลิกงานแล้ว", "info");
        }}
      />
      <ConfirmDialog
        open={confirm === "replace"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title={`เปลี่ยนคนรับงานแทน${ant?.name ?? "มด"}?`}
        description={
          task.requestId
            ? "งานนี้จะปิด แล้วคำขอกลับขึ้นบอร์ดให้มดคนอื่นเสนอราคาใหม่" + (task.status === "paid" ? " · คืนเงินที่จ่ายแล้ว (DEMO)" : "")
            : "งานจะกลับขึ้นบอร์ดให้มดคนอื่นรับต่อ" + (task.status === "paid" ? " · คืนเงินที่จ่ายแล้ว (DEMO) แล้วจ่ายใหม่เมื่อมีคนรับ" : "")
        }
        confirmLabel="เปลี่ยนคนรับงาน"
        onConfirm={async () => {
          if ((await replace.mutate(task.id)).ok) toast("งานกลับขึ้นบอร์ดแล้ว รอคนใหม่รับงาน", "success");
        }}
      />
      <ConfirmDialog
        open={confirm === "received"}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title="ได้รับของครบแล้วใช่ไหม?"
        description={`ระบบจะโอน ${baht(task.total)} ให้${ant?.name ?? "มด"}ทันที (DEMO) · โอนแล้วย้อนกลับไม่ได้ ถ้าของไม่ครบให้กด “มีปัญหา” แทน`}
        confirmLabel="ได้รับแล้ว โอนเงิน"
        cancelLabel="ยังก่อน"
        onConfirm={async () => {
          if (!(await release.mutate(task.id)).ok) return false;
          toast("โอนเงินให้มดแล้ว (DEMO) ขอบคุณที่ใช้ Waddle", "success");
          router.push(`/tasks/${task.id}/review`);
        }}
      />
    </>
  );
}
