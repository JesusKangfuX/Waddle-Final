"use client";

import { TopBar } from "@/components/ui/top-bar";
import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, ClipboardList, Flag, Scale, ShoppingBag, Users } from "lucide-react";
import { data, useMutation, useQuery, type AdminChatLine, type AdminContentType, type DisputeResolution, type Report, type Task } from "@/lib/data";
import { baht, dateTime, timeAgo } from "@/lib/format";
import { heldAmount, sanitizeBaht } from "@/lib/money";
import { taskKindLabel } from "@/lib/services";
import { DISPUTE_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge, StatusTracker } from "@/components/ui/status-tracker";
import { RatingStars } from "@/components/ui/task-bits";
import { HandoffPhoto, Receipt } from "@/components/ui/task-blocks";
import { ConfirmButton, ConfirmDialog } from "@/components/ui/confirm-dialog";
import { dataSourceMode } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

const REPORT_REASON: Record<Report["reason"], string> = {
  unsafe: "ไม่ปลอดภัย",
  prohibited_item: "สินค้าต้องห้าม",
  academic_dishonesty: "ทุจริตการศึกษา",
  harassment: "พูดจาไม่เหมาะสม",
  scam: "หลอกลวง",
  other: "อื่น ๆ",
};

const REPORT_STATUS: Record<Report["status"], { label: string; tone: "red" | "sun" | "grass" }> = {
  open: { label: "ใหม่", tone: "red" },
  reviewing: { label: "กำลังตรวจ", tone: "sun" },
  closed: { label: "ปิดแล้ว", tone: "grass" },
};

function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-4">
      <h1 className="font-display text-2xl font-bold">{children}</h1>
      {sub ? <p className="text-sm text-ink-muted">{sub}</p> : null}
    </div>
  );
}

/** AD1 แดชบอร์ด */
export function AdminDashboardScreen() {
  const { data: stats } = useQuery("admin:stats", () => data.getAdminStats());
  const { data: disputes } = useQuery("admin:disputes", () => data.listDisputes());
  const { data: reports } = useQuery("admin:reports", () => data.listReports());
  const tiles = stats
    ? [
        { label: "โพสต์ที่ระบบบล็อก", value: stats.blockedPosts, icon: AlertTriangle, tone: "bg-sun-100" },
        { label: "งานที่กำลังดำเนินการ", value: stats.activeTasks, icon: ClipboardList, tone: "bg-orange-100" },
        { label: "ข้อพิพาทเปิดอยู่", value: stats.openDisputes, icon: Scale, tone: "bg-red-100" },
        { label: "รายงานรอตรวจ", value: stats.openReports, icon: Flag, tone: "bg-sun-100" },
        { label: "ผู้ใช้", value: stats.users, icon: Users, tone: "bg-sky-100" },
        { label: "สินค้าในตลาด", value: stats.listings, icon: ShoppingBag, tone: "bg-grass-100" },
        { label: "กิจกรรม", value: stats.activities, icon: Users, tone: "bg-cream-deep" },
      ]
    : [];
  return (
    <>
      <PageTitle sub={dataSourceMode() === "supabase" ? "ภาพรวมเดโม (ข้อมูลจริงในฐานข้อมูล)" : "ภาพรวมเดโม (ข้อมูลในเครื่องนี้)"}>แดชบอร์ด</PageTitle>
      {stats ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {tiles.map((t) => (
            <Card key={t.label} className="flex items-center gap-3 p-4">
              <span className={`grid size-11 place-items-center rounded-full border border-line ${t.tone}`}>
                <t.icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block font-display text-2xl font-bold">{t.value}</span>
                <span className="text-xs text-ink-muted">{t.label}</span>
              </span>
            </Card>
          ))}
        </div>
      ) : (
        <ListSkeleton rows={2} />
      )}
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section aria-labelledby="ad-disputes" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 id="ad-disputes" className="text-lg font-bold">
              ข้อพิพาทล่าสุด
            </h2>
            <Link href="/admin/disputes" className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-700">
              ดูทั้งหมด
            </Link>
          </div>
          {disputes?.slice(0, 3).map((t) => (
            <Card key={t.id} asChild interactive>
              <Link href={`/admin/disputes/${t.id}`} className="flex items-center justify-between gap-2 p-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t.title}</span>
                  <span className="text-xs text-ink-muted">{t.dispute ? timeAgo(t.dispute.openedAt) : ""}</span>
                </span>
                <StatusBadge status={t.status} />
              </Link>
            </Card>
          ))}
        </section>
        <section aria-labelledby="ad-reports" className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 id="ad-reports" className="text-lg font-bold">
              รายงานล่าสุด
            </h2>
            <Link href="/admin/reports" className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-700">
              ดูทั้งหมด
            </Link>
          </div>
          {reports?.slice(0, 3).map((r) => (
            <Card key={r.id} className="flex items-center justify-between gap-2 p-3">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{REPORT_REASON[r.reason]}</span>
                <span className="text-xs text-ink-muted">
                  {r.target.type}:{r.target.id} · {timeAgo(r.at)}
                </span>
              </span>
              <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
            </Card>
          ))}
        </section>
      </div>
    </>
  );
}

/** AD2 รายการข้อพิพาท */
export function AdminDisputesScreen() {
  const { data: disputes, loading } = useQuery("admin:disputes", () => data.listDisputes());
  return (
    <>
      <PageTitle sub="เงินพักกลางจนกว่าจะตัดสิน">ข้อพิพาท</PageTitle>
      {loading && !disputes ? (
        <ListSkeleton rows={3} />
      ) : disputes && disputes.length ? (
        <div className="flex flex-col gap-3">
          {disputes.map((t) => (
            <Card key={t.id} asChild interactive>
              <Link href={`/admin/disputes/${t.id}`} className="flex flex-col gap-1 p-4">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold">{t.title}</span>
                  <StatusBadge status={t.status} />
                </span>
                <span className="text-sm text-ink-soft">
                  {DISPUTE_REASONS.find((r) => r.key === t.dispute?.reason)?.label} · {baht(t.total)} · {t.dispute ? timeAgo(t.dispute.openedAt) : ""}
                </span>
                <span className="line-clamp-2 text-sm text-ink-muted">{t.dispute?.detail}</span>
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState goose="empty" title="ไม่มีข้อพิพาท" />
      )}
    </>
  );
}

/** AD3 รายละเอียดข้อพิพาท + ตัดสิน (คืนเต็ม · แบ่งเงิน · โอนเต็ม + เหตุผล · D-127) */
const DECISION_TEXT: Record<DisputeResolution, { title: string; confirm: string; done: string }> = {
  refund_user: { title: "ตัดสินให้คืนเงินคนฝาก?", confirm: "คืนเงินคนฝาก", done: "คืนเงินคนฝากแล้ว (DEMO)" },
  split: { title: "ตัดสินแบ่งเงิน?", confirm: "แบ่งเงิน", done: "แบ่งเงินแล้ว (DEMO)" },
  release_ant: { title: "ตัดสินให้โอนเงินให้คนรับงาน?", confirm: "โอนให้คนรับงาน", done: "โอนเงินให้คนรับงานแล้ว (DEMO)" },
};

export function AdminDisputeScreen() {
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const resolve = useMutation(data.resolveDispute);
  const [decision, setDecision] = useState<null | DisputeResolution>(null);
  const [refund, setRefund] = useState("");
  const [note, setNote] = useState("");

  if (loading && !task) return <PageSkeleton />;
  if (!task || !task.dispute)
    return (
      <>
        <TopBar title="ข้อพิพาท" backHref="/admin/disputes" />
        <EmptyState goose="error" title="ไม่พบข้อพิพาทนี้" />
      </>
    );
  const requester = users?.find((u) => u.id === task.requesterId);
  const ant = users?.find((u) => u.id === task.antId);
  const resolved = Boolean(task.dispute.resolution);
  const held = heldAmount(task);
  const refundN = Number(refund) || 0;
  const refundError = decision === "split" && refund !== "" && (refundN < 1 || refundN >= held) ? `ใส่ยอดระหว่าง ฿1 ถึง ฿${held - 1}` : undefined;
  const runnerWord = task.kind === "freelance" ? "ฟรีแลนซ์" : "คนรับงาน";
  // ตลาด: ค่าของเป็นของผู้ขาย ค่าหิ้วเป็นของคนรับงาน → ยอดคืนหักจากค่าของก่อน (B-48)
  const market = task.kind === "market" && Boolean(task.listingId);
  const splitOf = (r: number) =>
    market ? `ผู้ขายได้ ${baht(Math.max(task.itemsTotal - r, 0))} · ${runnerWord}ได้ ${baht(Math.max(task.fee - Math.max(r - task.itemsTotal, 0), 0))}` : `${runnerWord}ได้ ${baht(Math.max(held - r, 0))}`;
  const outcome = (d: NonNullable<Task["dispute"]>) =>
    d.resolution === "split"
      ? `แบ่งเงิน: คืนคนฝาก ${baht(d.refundAmount ?? 0)} · ${splitOf(d.refundAmount ?? 0)} (DEMO)`
      : d.resolution === "refund_user"
        ? "คืนเงินคนฝาก (DEMO)"
        : `โอนเงินให้${runnerWord} (DEMO)`;

  return (
    <>
      <Link href="/admin/disputes" className="mb-2 inline-flex min-h-11 items-center text-sm font-semibold text-orange-700">
        ← ข้อพิพาททั้งหมด
      </Link>
      <div className="mb-4 flex items-center gap-3">
        <Goose state="serious" context="safety" size={80} decorative />
        <div>
          <h1 className="font-display text-2xl font-bold">{task.title}</h1>
          <p className="text-sm text-ink-muted">
            {taskKindLabel(task)} · <span className="font-mono font-semibold text-ink">{task.id}</span>
          </p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card tone="red" className="flex flex-col gap-1 p-4">
            <p className="flex items-center gap-2 font-bold">
              <AlertTriangle className="size-5" aria-hidden />
              {DISPUTE_REASONS.find((r) => r.key === task.dispute?.reason)?.label}
            </p>
            <p className="text-ink-soft">{task.dispute.detail}</p>
            <p className="text-xs text-ink-muted">เปิดเมื่อ {dateTime(task.dispute.openedAt)}</p>
          </Card>
          <Card className="flex flex-col gap-3 p-4">
            {[
              { role: "คนฝาก", u: requester },
              { role: runnerWord, u: ant },
            ].map(({ role, u }) =>
              u ? (
                <div key={role} className="flex items-center gap-3">
                  <Avatar name={u.name} tone={u.tone} src={u.avatar} size="sm" />
                  <span className="flex-1">
                    <span className="block font-semibold">{u.name}</span>
                    <span className="text-xs text-ink-muted">{role}</span>
                  </span>
                  <RatingStars value={u.rating} />
                </div>
              ) : null,
            )}
          </Card>
          <Card className="flex flex-col gap-3 p-4">
            <h2 className="font-bold">หลักฐาน</h2>
            {task.handoffPhoto ? <HandoffPhoto photo={task.handoffPhoto} /> : <p className="text-sm text-ink-muted">ไม่มีรูปตอนส่งของ</p>}
            {task.dispute?.photos?.length ? (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-ink">รูปที่แนบตอนแจ้งปัญหา</p>
                <div className="flex flex-wrap gap-2">
                  {task.dispute.photos.map((p, i) => (
                    <a key={p} href={p} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img loading="lazy" decoding="async" src={p} alt={`รูปหลักฐาน ${i + 1}`} className="max-h-40 w-auto rounded-xl object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">ผู้แจ้งไม่ได้แนบรูป</p>
            )}
          </Card>
          {task.threadId ? <DisputeChatHistory taskId={task.id} /> : null}
        </div>
        <div className="flex flex-col gap-4">
          <Receipt task={task} viewer="admin" revealed />
          <Card className="p-4">
            <StatusTracker status={task.status} timeline={task.timeline} />
          </Card>
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-3">
        {resolved ? (
          <Notice tone="info" title="ตัดสินแล้ว">
            {outcome(task.dispute)} · {task.dispute.resolvedAt ? dateTime(task.dispute.resolvedAt) : ""}
            {task.dispute.note ? <span className="mt-1 block">เหตุผล: {task.dispute.note}</span> : null}
          </Notice>
        ) : (
          <>
            <p className="text-sm text-ink-muted">ระบบถือเงินไว้ {baht(held)} · เลือกผลการตัดสิน ทั้งสองฝ่ายจะเห็นผลและเหตุผลในแชทของงาน</p>
            <div className="grid grid-cols-3 gap-2">
              <Button variant="secondary" onClick={() => setDecision("refund_user")}>
                คืนเต็ม
              </Button>
              <Button variant="secondary" onClick={() => setDecision("split")} disabled={held < 2}>
                แบ่งเงิน
              </Button>
              <Button onClick={() => setDecision("release_ant")}>โอนเต็ม</Button>
            </div>
          </>
        )}
      </div>
      <ConfirmDialog
        open={decision !== null}
        onOpenChange={(v) => {
          if (!v) setDecision(null);
        }}
        tone={decision === "refund_user" ? "danger" : "primary"}
        title={decision ? DECISION_TEXT[decision].title : ""}
        description={
          decision === "split"
            ? market
              ? `ระบบถือเงินไว้ ${baht(held)} (ค่าของ ${baht(task.itemsTotal)} ของผู้ขาย + ค่าหิ้ว ${baht(task.fee)}) · ยอดคืนหักจากค่าของก่อน · ตัดสินแล้วแก้ไม่ได้ (DEMO)`
              : `ระบบถือเงินไว้ ${baht(held)} · ใส่ยอดที่คืนคนฝาก ที่เหลือโอนให้${runnerWord} · ตัดสินแล้วแก้ไม่ได้ (DEMO)`
            : decision === "refund_user"
              ? `คืน ${baht(held)} ให้คนฝาก · ตัดสินแล้วแก้ไม่ได้ ทั้งสองฝ่ายจะได้รับแจ้งในแชท (DEMO)`
              : `โอน ${baht(held)} ให้${runnerWord} · ตัดสินแล้วแก้ไม่ได้ ทั้งสองฝ่ายจะได้รับแจ้งในแชท (DEMO)`
        }
        confirmLabel={decision ? DECISION_TEXT[decision].confirm : ""}
        cancelLabel="ยังไม่ตัดสิน"
        onConfirm={async () => {
          if (!decision) return;
          if (decision === "split" && (refundN < 1 || refundN >= held)) {
            toast(`ใส่ยอดคืนระหว่าง ฿1 ถึง ฿${held - 1}`, "error");
            return false;
          }
          const res = await resolve.mutate(task.id, decision, { refund: decision === "split" ? refundN : undefined, note });
          if (!res.ok) return false;
          toast(DECISION_TEXT[decision].done, "success");
          setRefund("");
          setNote("");
        }}
      >
        {decision === "split" ? (
          <Field label="คืนคนฝาก (บาท)" htmlFor="split-refund" error={refundError} hint={refundN >= 1 && refundN < held ? splitOf(refundN) : `ระหว่าง ฿1 ถึง ฿${held - 1}`} className="mb-3">
            <Input id="split-refund" inputMode="numeric" value={refund} onChange={(e) => setRefund(sanitizeBaht(e.target.value, 5))} aria-invalid={Boolean(refundError)} />
          </Field>
        ) : null}
        <Field label="เหตุผล" htmlFor="decision-note" optional hint="ส่งเข้าแชทของงานให้ทั้งสองฝ่ายเห็น">
          <Textarea id="decision-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="min-h-20" />
        </Field>
      </ConfirmDialog>
    </>
  );
}

const CHAT_ROLE: Record<AdminChatLine["role"], string> = { requester: "คนฝาก", runner: "คนรับงาน", system: "ระบบ", other: "" };

/** ประวัติแชทของงาน สำหรับแอดมิน (อ่านอย่างเดียว · แอดมินไม่ได้อยู่ในห้องแชท) */
function DisputeChatHistory({ taskId }: { taskId: string }) {
  const { data: lines, loading } = useQuery(`admin:chat:${taskId}`, () => data.adminTaskMessages(taskId));
  return (
    <Card className="flex flex-col gap-3 p-4">
      <div>
        <h2 className="font-bold">ประวัติแชทของงาน</h2>
        <p className="text-xs text-ink-muted">อ่านอย่างเดียว · แอดมินไม่ได้อยู่ในห้องนี้ ผลการตัดสินจะส่งเข้าแชทให้ทั้งสองฝ่าย</p>
      </div>
      {loading && !lines ? (
        <ListSkeleton rows={3} />
      ) : lines && lines.length ? (
        <ol className="flex max-h-96 flex-col gap-2 overflow-y-auto pr-1" aria-label="ข้อความในแชทของงาน">
          {lines.map((m) => (
            <li key={m.id} className={m.role === "system" ? "rounded-xl bg-cream-deep px-3 py-2 text-xs text-ink-muted" : "rounded-xl border border-ink/5 bg-white px-3 py-2"}>
              {m.role !== "system" ? (
                <p className="text-xs font-semibold text-ink">
                  {m.senderName ?? "ผู้ใช้"}
                  {CHAT_ROLE[m.role] ? <span className="font-normal text-ink-muted"> · {CHAT_ROLE[m.role]}</span> : null}
                </p>
              ) : null}
              <p className={m.role === "system" ? "" : "text-sm text-ink-soft"}>{m.voice ? "🎤 ข้อความเสียง" : m.text}</p>
              <p className="mt-0.5 text-[11px] text-ink-muted">{dateTime(m.at)}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-ink-muted">ยังไม่มีข้อความในแชทนี้</p>
      )}
    </Card>
  );
}

/** AD4 รายงาน */
/** SOS (B-102): รายงาน "ไม่ปลอดภัย" ที่มาจากปุ่ม SOS — ป้ายด่วน ปักไว้บนสุด ลิงก์ไปหาคนกด */
const isSos = (r: Report) => r.reason === "unsafe" && /SOS/.test(r.detail);

/** ปุ่มนำเนื้อหาออก (แอดมิน · B-107) */
function RemoveContentButton({ type, id, label }: { type: AdminContentType; id: string; label: string }) {
  const remove = useMutation(data.adminRemoveContent);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        นำออก
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`นำ${label}นี้ออก?`}
        description="เนื้อหาจะถูกลบออกจากแอป เจ้าของได้รับแจ้งเตือนพร้อมเหตุผล · รายงานที่เกี่ยวข้องปิดให้อัตโนมัติ"
        confirmLabel="นำออก"
        onConfirm={async () => {
          if (!(await remove.mutate(type, id, reason)).ok) return false;
          toast("นำออกแล้ว", "success");
        }}
      >
        <Field label="เหตุผล (ส่งให้เจ้าของ)" htmlFor={`rm-${id}`} optional>
          <Input id={`rm-${id}`} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** บัญชีที่ถูกระงับ (R-12: เว็บจริงอ่านจากฟังก์ชันแอดมิน เพราะรายชื่อผู้ใช้ทั่วไปไม่มีสถานะนี้) */
function useSuspendedIds() {
  const { data: ids } = useQuery("admin:suspended", () => data.adminListSuspended());
  return (id: string) => Boolean(ids?.includes(id));
}

/** ปุ่มระงับ/ยกเลิกระงับบัญชี (แอดมิน · B-107) */
function SuspendButton({ userId, suspended, name }: { userId: string; suspended?: boolean; name?: string }) {
  const set = useMutation(data.adminSetSuspended);
  // R-13: กล่องยืนยันบอกชื่อคนที่จะโดนระงับ
  const who = name ? ` “${name}”` : "";
  return (
    <ConfirmButton
      size="sm"
      variant="secondary"
      tone={suspended ? "primary" : "danger"}
      title={suspended ? (who ? `ยกเลิกการระงับบัญชี${who}?` : "ยกเลิกการระงับบัญชี?") : who ? `ระงับบัญชี${who}?` : "ระงับบัญชีนี้?"}
      description={suspended ? "ผู้ใช้กลับมาใช้งานได้ตามปกติ" : "ผู้ใช้จะทำอะไรในแอปไม่ได้ (ฝากงาน รับงาน ส่งข้อความ ฯลฯ) · งานที่ยังรอคนรับถูกปิด ประกาศที่ขายอยู่ถูกปิด"}
      confirmLabel={suspended ? "ยกเลิกระงับ" : "ระงับบัญชี"}
      onConfirm={async () => {
        if (!(await set.mutate(userId, !suspended)).ok) return false;
        toast(suspended ? "ยกเลิกการระงับแล้ว" : "ระงับบัญชีแล้ว", "success");
      }}
    >
      {suspended ? "ยกเลิกระงับ" : "ระงับบัญชี"}
    </ConfirmButton>
  );
}

export function AdminReportsScreen() {
  const isSuspended = useSuspendedIds();
  const { data: raw, loading } = useQuery("admin:reports", () => data.listReports());
  const { data: users } = useQuery("users", () => data.listUsers());
  const setStatus = useMutation(data.setReportStatus);
  // SOS ที่ยังไม่ปิดขึ้นก่อน
  const reports = raw ? [...raw].sort((a, b) => Number(isSos(b) && b.status !== "closed") - Number(isSos(a) && a.status !== "closed")) : raw;
  return (
    <>
      <PageTitle sub="รายงานจากผู้ใช้และปุ่ม SOS">รายงาน</PageTitle>
      {loading && !reports ? (
        <ListSkeleton rows={3} />
      ) : reports && reports.length ? (
        <div className="flex flex-col gap-3">
          {reports.map((r) => (
            <Card key={r.id} className={cn("flex flex-col gap-2 p-4", isSos(r) && r.status !== "closed" && "border-2 border-red-500")}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-bold">
                  {isSos(r) ? <Badge tone="red">SOS ด่วน</Badge> : null}
                  {REPORT_REASON[r.reason]}
                </span>
                <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
              </div>
              {isSos(r) ? (
                <p className="text-sm">
                  <Link href={`/users/${r.reporterId}`} className="font-semibold text-orange-700 underline underline-offset-2">
                    เปิดโปรไฟล์คนกด SOS ({users?.find((u) => u.id === r.reporterId)?.name ?? "ผู้ใช้"})
                  </Link>{" "}
                  · ทักแชทจากหน้าโปรไฟล์ได้
                </p>
              ) : null}
              <p className="text-sm text-ink-soft">{r.detail}</p>
              <p className="text-xs text-ink-muted">
                <ReportTargetLabel target={r.target} users={users} /> · โดย {users?.find((u) => u.id === r.reporterId)?.name ?? "ผู้ใช้"} · {timeAgo(r.at)}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0 font-semibold">สถานะ</span>
                <Select value={r.status} onChange={(e) => setStatus.mutate(r.id, e.target.value as Report["status"])} className="h-11">
                  <option value="open">ใหม่</option>
                  <option value="reviewing">กำลังตรวจ</option>
                  <option value="closed">ปิดแล้ว</option>
                </Select>
              </label>
              {/* R-13: รายงานเรื่องทั่วไปเก็บตัวคนรายงานเป็นเป้าหมาย → ไม่มีปุ่มระงับ (จะไประงับคนที่มารายงานเอง) */}
              {r.target.type === "listing" || r.target.type === "lostfound" || (r.target.type === "user" && !isSos(r) && r.target.id !== r.reporterId) ? (
                <div className="flex flex-wrap gap-2">
                  {r.target.type === "user" ? (
                    <SuspendButton userId={r.target.id} suspended={isSuspended(r.target.id)} name={users?.find((u) => u.id === r.target.id)?.name} />
                  ) : (
                    <RemoveContentButton type={r.target.type} id={r.target.id} label={r.target.type === "listing" ? "ประกาศ" : "ประกาศของหาย"} />
                  )}
                </div>
              ) : null}
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState goose="empty" title="ไม่มีรายงาน" />
      )}
    </>
  );
}

/** เป้าหมายของรายงานเป็นชื่อที่อ่านออก (เดิมโชว์ id ดิบ เช่น user:0000…) */
function ReportTargetLabel({ target, users }: { target: Report["target"]; users?: { id: string; name: string }[] }) {
  const { data: listings } = useQuery(target.type === "listing" ? "listings:all:" : null, () => data.listListings({}));
  if (target.type === "user") {
    const u = users?.find((x) => x.id === target.id);
    return (
      <Link href={`/users/${target.id}`} className="font-semibold text-orange-700 underline-offset-2 hover:underline">
        ผู้ใช้ {u?.name ?? ""}
      </Link>
    );
  }
  if (target.type === "listing") {
    const l = listings?.find((x) => x.id === target.id);
    return (
      <Link href={`/market/${target.id}`} className="font-semibold text-orange-700 underline-offset-2 hover:underline">
        ประกาศ {l ? `“${l.title}”` : ""}
      </Link>
    );
  }
  if (target.type === "lostfound")
    return (
      <Link href={`/lost-found/${target.id}`} className="font-semibold text-orange-700 underline-offset-2 hover:underline">
        ประกาศของหาย
      </Link>
    );
  return <span>{target.type === "task" ? `งาน #${target.id.slice(-6).toUpperCase()}` : "ข้อความในแชท"}</span>;
}

/** AD5 ผู้ใช้ */
export function AdminUsersScreen() {
  const isSuspended = useSuspendedIds();
  const { data: users, loading } = useQuery("users", () => data.listUsers());
  return (
    <>
      <PageTitle sub="ผู้ใช้ทั้งหมด · แตะเพื่อดูโปรไฟล์ · ระงับบัญชีที่ทำผิดกฎได้">ผู้ใช้</PageTitle>
      {loading && !users ? (
        <ListSkeleton rows={4} />
      ) : (
        <ul className="flex flex-col gap-2">
          {users?.map((u) => (
            <li key={u.id} className="flex flex-col gap-2 rounded-2xl border border-ink/5 bg-white p-3">
              <Link href={`/users/${u.id}`} className="flex items-center gap-3">
                <Avatar name={u.name} tone={u.tone} src={u.avatar} size="sm" verified={u.verified} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{u.name}</span>
                  <span className="block truncate text-xs text-ink-muted">{u.faculty}</span>
                </span>
                <span className="text-right text-xs text-ink-muted">
                  {u.reviewCount > 0 ? <RatingStars value={u.rating} /> : <span className="block">ยังไม่มีรีวิว</span>}
                  <span className="block">คนรับงาน {u.antJobsDone} งาน</span>
                </span>
              </Link>
              <div className="flex items-center justify-end gap-2">
                {isSuspended(u.id) ? <Badge tone="red">ถูกระงับ</Badge> : null}
                <SuspendButton userId={u.id} suspended={isSuspended(u.id)} name={u.name} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const LISTING_STATUS: Record<string, string> = { available: "ขายอยู่", reserved: "จองแล้ว", sold: "ขายแล้ว", soldout: "หมด" };

/** AD6 ประกาศ/สินค้า/กิจกรรม */
export function AdminListingsScreen() {
  const { data: listings } = useQuery("listings:all:", () => data.listListings({}));
  const { data: activities } = useQuery("activities:all", () => data.listActivities("all"));
  const { data: lf } = useQuery("lostfound", () => data.listLostFound());
  const sections = [
    {
      title: "ตลาด",
      type: "listing" as const,
      label: "ประกาศ",
      items: listings?.map((l) => ({ id: l.id, title: l.title, meta: `${baht(l.price)} · ${LISTING_STATUS[l.status] ?? l.status}`, href: `/market/${l.id}` })),
    },
    {
      title: "กิจกรรม",
      type: "activity" as const,
      label: "กิจกรรม",
      items: activities?.map((a) => ({ id: a.id, title: a.title, meta: `${a.participantIds.length}/${a.capacity} คน`, href: `/activities/${a.id}` })),
    },
    {
      title: "Lost & Found",
      type: "lostfound" as const,
      label: "ประกาศของหาย",
      items: lf?.map((p) => ({ id: p.id, title: p.title, meta: `${p.type === "lost" ? "ของหาย" : "เจอของ"} · ${p.status === "resolved" ? "ปิดแล้ว" : "เปิดอยู่"}`, href: `/lost-found/${p.id}` })),
    },
  ];
  return (
    <>
      <PageTitle sub="ตลาด กิจกรรม และของหายทั้งหมด · แตะเพื่อเปิดดู · นำเนื้อหาที่ผิดกฎออกได้">ประกาศ</PageTitle>
      <div className="flex flex-col gap-6">
        {sections.map((s) => (
          <section key={s.title} className="flex flex-col gap-2" aria-label={s.title}>
            <h2 className="text-lg font-bold">{s.title}</h2>
            {s.items ? (
              <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
                {s.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-2 pr-3">
                    <Link href={i.href} className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-3 px-4 py-2">
                      <span className="truncate font-semibold">{i.title}</span>
                      <span className="shrink-0 text-xs text-ink-muted">{i.meta}</span>
                    </Link>
                    <RemoveContentButton type={s.type} id={i.id} label={s.label} />
                  </li>
                ))}
              </ul>
            ) : (
              <ListSkeleton rows={2} />
            )}
          </section>
        ))}
      </div>
    </>
  );
}
