"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, ClipboardList, Flag, Scale, ShoppingBag, Users } from "lucide-react";
import { data, useMutation, useQuery, type Report } from "@/lib/data";
import { baht, dateTime, timeAgo } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { DISPUTE_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Select } from "@/components/ui/field";
import { Notice } from "@/components/ui/notice";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge, StatusTracker } from "@/components/ui/status-tracker";
import { RatingStars } from "@/components/ui/task-bits";
import { HandoffPhoto, Receipt } from "@/components/ui/task-blocks";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { dataSourceMode } from "@/lib/supabase/env";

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

/** AD3 รายละเอียดข้อพิพาท + ตัดสิน */
export function AdminDisputeScreen() {
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const resolve = useMutation(data.resolveDispute);
  const [decision, setDecision] = useState<null | "refund_user" | "release_ant">(null);

  if (loading && !task) return <PageSkeleton />;
  if (!task || !task.dispute) return <EmptyState goose="error" title="ไม่พบข้อพิพาทนี้" />;
  const requester = users?.find((u) => u.id === task.requesterId);
  const ant = users?.find((u) => u.id === task.antId);
  const resolved = Boolean(task.dispute.resolution);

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
              { role: "คนรับงาน", u: ant },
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
            {task.handoffPhoto ? <HandoffPhoto /> : <p className="text-sm text-ink-muted">ไม่มีรูปตอนส่งของ</p>}
            {task.threadId ? (
              <Link href={`/chat/${task.threadId}`} className="text-sm font-semibold text-orange-700 underline underline-offset-2">
                เปิดประวัติแชทของงาน
              </Link>
            ) : null}
          </Card>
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
            {task.dispute.resolution === "refund_user" ? "คืนเงินคนฝาก (DEMO)" : "โอนเงินให้คนรับงาน (DEMO)"} · {task.dispute.resolvedAt ? dateTime(task.dispute.resolvedAt) : ""}
          </Notice>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setDecision("refund_user")}>
              คืนเงินคนฝาก
            </Button>
            <Button onClick={() => setDecision("release_ant")}>โอนเงินให้คนรับงาน</Button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={decision !== null}
        onOpenChange={(v) => !v && setDecision(null)}
        tone={decision === "release_ant" ? "primary" : "danger"}
        title={decision === "release_ant" ? "ตัดสินให้โอนเงินให้คนรับงาน?" : "ตัดสินให้คืนเงินคนฝาก?"}
        description={`ยอด ${baht(task.total)} · ตัดสินแล้วแก้ไม่ได้ ทั้งสองฝ่ายจะได้รับแจ้งในแชท (DEMO)`}
        confirmLabel={decision === "release_ant" ? "โอนให้คนรับงาน" : "คืนเงินคนฝาก"}
        cancelLabel="ยังไม่ตัดสิน"
        onConfirm={async () => {
          if (!decision) return;
          if ((await resolve.mutate(task.id, decision)).ok) toast(decision === "release_ant" ? "โอนเงินให้คนรับงานแล้ว (DEMO)" : "คืนเงินคนฝากแล้ว (DEMO)", "success");
        }}
      />
    </>
  );
}

/** AD4 รายงาน */
export function AdminReportsScreen() {
  const { data: reports, loading } = useQuery("admin:reports", () => data.listReports());
  const { data: users } = useQuery("users", () => data.listUsers());
  const setStatus = useMutation(data.setReportStatus);
  return (
    <>
      <PageTitle sub="รายงานจากผู้ใช้และปุ่ม SOS">รายงาน</PageTitle>
      {loading && !reports ? (
        <ListSkeleton rows={3} />
      ) : reports && reports.length ? (
        <div className="flex flex-col gap-3">
          {reports.map((r) => (
            <Card key={r.id} className="flex flex-col gap-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold">{REPORT_REASON[r.reason]}</span>
                <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
              </div>
              <p className="text-sm text-ink-soft">{r.detail}</p>
              <p className="text-xs text-ink-muted">
                เป้าหมาย {r.target.type}:{r.target.id} · โดย {users?.find((u) => u.id === r.reporterId)?.name ?? r.reporterId} · {timeAgo(r.at)}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <span className="shrink-0 font-semibold">สถานะ</span>
                <Select value={r.status} onChange={(e) => setStatus.mutate(r.id, e.target.value as Report["status"])} className="h-11">
                  <option value="open">ใหม่</option>
                  <option value="reviewing">กำลังตรวจ</option>
                  <option value="closed">ปิดแล้ว</option>
                </Select>
              </label>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState goose="empty" title="ไม่มีรายงาน" />
      )}
    </>
  );
}

/** AD5 ผู้ใช้ */
export function AdminUsersScreen() {
  const { data: users, loading } = useQuery("users", () => data.listUsers());
  return (
    <>
      <PageTitle sub="ยืนยันด้วยบัญชี มจธ. (Azure) ในเฟส 6">ผู้ใช้</PageTitle>
      {loading && !users ? (
        <ListSkeleton rows={4} />
      ) : (
        <ul className="flex flex-col gap-2">
          {users?.map((u) => (
            <li key={u.id}>
              <Link href={`/users/${u.id}`} className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3">
                <Avatar name={u.name} tone={u.tone} src={u.avatar} size="sm" verified={u.verified} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{u.name}</span>
                  <span className="block truncate text-xs text-ink-muted">{u.faculty}</span>
                </span>
                <span className="text-right text-xs text-ink-muted">
                  <RatingStars value={u.rating} />
                  <span className="block">คนรับงาน {u.antJobsDone} งาน</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** AD6 ประกาศ/สินค้า/กิจกรรม */
export function AdminListingsScreen() {
  const { data: listings } = useQuery("listings:all:", () => data.listListings({}));
  const { data: activities } = useQuery("activities:all", () => data.listActivities("all"));
  const { data: lf } = useQuery("lostfound", () => data.listLostFound());
  const sections = [
    { title: "ตลาด", items: listings?.map((l) => ({ id: l.id, title: l.title, meta: `${baht(l.price)} · ${l.status}`, href: `/market/${l.id}` })) },
    { title: "กิจกรรม", items: activities?.map((a) => ({ id: a.id, title: a.title, meta: `${a.participantIds.length}/${a.capacity} คน`, href: `/activities/${a.id}` })) },
    { title: "Lost & Found", items: lf?.map((p) => ({ id: p.id, title: p.title, meta: `${p.type === "lost" ? "ของหาย" : "เจอของ"} · ${p.status}`, href: `/lost-found/${p.id}` })) },
  ];
  return (
    <>
      <PageTitle sub="ตรวจประกาศที่ถูกรายงาน (ซ่อน/ลบจริงในเฟส 6)">ประกาศ</PageTitle>
      <div className="flex flex-col gap-6">
        {sections.map((s) => (
          <section key={s.title} className="flex flex-col gap-2" aria-label={s.title}>
            <h2 className="text-lg font-bold">{s.title}</h2>
            {s.items ? (
              <ul className="divide-y divide-ink/6 rounded-2xl border border-ink/5 bg-white">
                {s.items.map((i) => (
                  <li key={i.id}>
                    <Link href={i.href} className="flex min-h-12 items-center justify-between gap-3 px-4 py-2">
                      <span className="truncate font-semibold">{i.title}</span>
                      <span className="shrink-0 text-xs text-ink-muted">{i.meta}</span>
                    </Link>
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
