"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArtGlyph } from "@/components/ui/task-art";
import { data, useMutation, useQuery, type SkillCategory, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { SKILL_CATEGORIES, SKILL_EMOJI } from "@/lib/skills";
import { toast } from "@/lib/toast";
import { useCapabilities, useRunnerMode } from "@/components/ui/access";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { JobCard } from "@/features/ant/ant-screens";
import { BidSheet } from "@/features/ant/bid-sheet";
import { MyJobPostsAll } from "@/features/freelance/my-job-posts";
import { RequestBoard } from "@/features/request/request-board";
import { LeadCard } from "@/features/provider/provider-screens";
import { cn } from "@/lib/utils";

/** บอร์ดไหน + แท็บไหน (?tab=) · ลิงก์เดิม ?tab=campus / ?tab=mine ยังใช้ได้ */
type Board = "freelance" | "campus";
type View = "all" | "borrow" | "mine";
const boardHref = (board: Board, view: View) =>
  board === "campus"
    ? view === "mine"
      ? "/freelance/jobs?tab=campus-mine"
      : view === "borrow"
        ? "/freelance/jobs?tab=campus-borrow"
        : "/freelance/jobs?tab=campus"
    : view === "mine"
      ? "/freelance/jobs?tab=mine"
      : "/freelance/jobs";

/**
 * บอร์ดงาน (แบบ Jobboard ของ Fastwork · D-053/D-054) — แยกเป็น 2 บอร์ดตามปุ่มที่กดเข้ามา (D-097)
 * บอร์ดฟรีแลนซ์ (/freelance/jobs): โพสต์หาฟรีแลนซ์ทั้งหมด | โพสต์ของฉัน (โพสต์หาฟรีแลนซ์ของฉัน + ปุ่มโพสต์งานใหม่)
 * บอร์ดงานในมอ (?tab=campus · คน มจธ.): งานฝากที่รอคนรับ | ที่ฉันฝาก (งานในมอของฉันที่รอคนรับ + ปุ่มฝากงานใหม่)
 * ไม่ปนกัน: เข้าบอร์ดฟรีแลนซ์จะไม่เห็นงานในมอ และกลับกัน
 * เสนอราคา/รับงานได้เฉพาะตอนอยู่โหมดรับงาน — โหมดจ้าง/ฝากงานดูได้อย่างเดียว (เปลี่ยนโหมดได้ที่ ตั้งค่า · D-059)
 */
export function JobBoardScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const { caps, guest, known } = useCapabilities();
  const signedIn = known && !guest;
  const campusOk = signedIn && caps.isKmutt;
  const want = params.get("tab") ?? "";
  const board: Board = want.startsWith("campus") && campusOk ? "campus" : "freelance";
  const runnerMode = useRunnerMode();
  // ประกาศขอยืมของ = งานของคนให้ยืม (ผู้ให้บริการ) → แท็บนี้มีเฉพาะโหมดรับงาน · ผู้จ้างดูประกาศของตัวเองที่ งานของฉัน
  const borrowTab = board === "campus" && signedIn && runnerMode;
  const view: View = signedIn && (want === "mine" || want === "campus-mine") ? "mine" : borrowTab && want === "campus-borrow" ? "borrow" : "all";
  const canPropose = signedIn && caps.canRun && runnerMode;
  const viewOnly = signedIn && caps.isKmutt && !runnerMode;
  const views: { key: View; label: string }[] = [
    { key: "all", label: board === "campus" ? "งานรอคนรับ" : "โพสต์ทั้งหมด" },
    ...(borrowTab ? [{ key: "borrow" as const, label: "ขอยืมของ" }] : []),
    ...(signedIn ? [{ key: "mine" as const, label: board === "campus" ? "ที่ฉันฝาก" : "โพสต์ของฉัน" }] : []),
  ];

  return (
    <>
      <TopBar
        title={board === "campus" ? "บอร์ดงานในมอ" : "บอร์ดงานฟรีแลนซ์"}
        subtitle={board === "campus" ? "งานฝากในมอที่รอคนรับ" : "ผู้จ้างโพสต์หาฟรีแลนซ์ · เสนอราคาได้"}
        backHref={board === "campus" ? "/campus" : "/freelance"}
      />
      <div className="flex flex-col gap-3 px-4 pb-10">
        {views.length > 1 ? (
          <div role="tablist" aria-label={board === "campus" ? "บอร์ดงานในมอ" : "บอร์ดงานฟรีแลนซ์"} className={cn("grid gap-1 rounded-full bg-cream-deep p-1", views.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {views.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={t.key === view}
                onClick={() => router.replace(boardHref(board, t.key), { scroll: false })}
                className={cn(
                  "press h-10 rounded-full px-1 text-sm font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  t.key === view ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        ) : null}

        {view === "mine" ? (
          <MyJobPostsAll scope={board} />
        ) : view === "borrow" ? (
          <RequestBoard />
        ) : board === "campus" ? (
          <CampusTab canRun={canPropose} />
        ) : (
          <FreelanceTab canPropose={canPropose} canTake={signedIn && caps.canRun} quiet={viewOnly} />
        )}
      </div>
    </>
  );
}

function FreelanceTab({ canPropose, canTake, quiet }: { canPropose: boolean; canTake: boolean; quiet: boolean }) {
  const { data: posts, loading } = useQuery("job-board", () => data.listJobBoard());
  const { data: outgoing } = useQuery(canPropose ? "my-outgoing" : null, () => data.listMyOutgoing());
  const [cat, setCat] = useState<SkillCategory | "all">("all");
  const cats = SKILL_CATEGORIES.filter((s) => (posts ?? []).some((p) => p.category === s.key));
  const shown = (posts ?? []).filter((p) => cat === "all" || p.category === cat);
  const sent = new Set((outgoing ?? []).flatMap((o) => (o.kind === "proposal" && o.jobId ? [o.jobId] : [])));
  return (
    <>
      {quiet ? null : (
        <p className="text-sm text-ink-muted">
          {canPropose ? "แตะโพสต์เพื่อดูรายละเอียดและส่งราคาเสนอ" : "ฟรีแลนซ์ (นักศึกษา มจธ. ที่ยืนยันแล้ว) แตะโพสต์เพื่อส่งราคาเสนอได้"}
        </p>
      )}
      <div role="radiogroup" aria-label="หมวดของโพสต์" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip role="radio" selected={cat === "all"} onClick={() => setCat("all")} className="h-9 px-3.5">
          ทุกหมวด
        </Chip>
        {cats.map((s) => (
          <Chip key={s.key} role="radio" selected={cat === s.key} onClick={() => setCat(s.key)} icon={<ArtGlyph emoji={SKILL_EMOJI[s.key]} />} className="h-9 px-3.5">
            {s.short}
          </Chip>
        ))}
      </div>
      {loading && !posts ? (
        <ListSkeleton rows={3} />
      ) : shown.length ? (
        <>
          <p className="text-sm text-ink-muted">{shown.length} โพสต์เปิดรับข้อเสนอ</p>
          <ul className="flex flex-col gap-3">
            {shown.map((p) => (
              <li key={p.id}>
                <LeadCard post={p} sent={sent.has(p.id)} canTake={canTake} canPropose={canPropose} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <EmptyState goose="empty" title="ยังไม่มีโพสต์ในหมวดนี้" description="อยากจ้างอะไร โพสต์งานให้ฟรีแลนซ์ส่งราคามาเสนอได้เลย" />
      )}
    </>
  );
}

/** งานในมอที่รอคนรับ — กดรับตามราคาที่คนฝากตั้ง หรือเสนอค่าหิ้วเอง (D-054) */
function CampusTab({ canRun: runner }: { canRun: boolean }) {
  const router = useRouter();
  const { data: session } = useQuery("session", () => data.getSession());
  // ปิดรับงานในมอที่ตั้งค่า (D-095) = ไม่แจ้งเตือน และกดรับ/เสนอราคาไม่ได้จนกว่าจะเปิด
  const closed = runner && session ? !session.antOnline : false;
  const canRun = runner && !closed;
  const { data: jobs, loading } = useQuery("open-jobs", () => data.listOpenJobs());
  const accept = useMutation(data.acceptJob);
  const [accepting, setAccepting] = useState<Task | null>(null);
  const [bidding, setBidding] = useState<Task | null>(null);
  return (
    <>
      {closed ? (
        <Link href="/settings" className="press flex items-center gap-2 rounded-2xl bg-sun-100 px-3.5 py-2.5 text-sm text-ink">
          <span className="min-w-0 flex-1">ปิดรับงานในมออยู่ · ดูได้อย่างเดียว</span>
          <span className="shrink-0 font-semibold text-orange-700">เปิดที่ตั้งค่า ›</span>
        </Link>
      ) : canRun ? (
        <p className="text-sm text-ink-muted">กดรับตามค่าหิ้วที่คนฝากตั้ง หรือ “เสนอราคา” ให้คนฝากเลือก</p>
      ) : null}
      {loading && !jobs ? (
        <ListSkeleton rows={3} />
      ) : jobs?.length ? (
        <>
          <p className="text-sm text-ink-muted">{jobs.length} งานรอคนรับ</p>
          <div className="flex flex-col gap-3">
            {jobs.map((t) => (
              <JobCard key={t.id} task={t} viewOnly={!canRun} onAccept={canRun ? () => setAccepting(t) : undefined} onBid={canRun ? () => setBidding(t) : undefined} />
            ))}
          </div>
        </>
      ) : (
        <EmptyState goose="empty" title="ยังไม่มีงานในมอรอคนรับ" description="เดี๋ยวมีงานเข้ามา เราจะแจ้งเตือน" />
      )}
      <ConfirmDialog
        open={Boolean(accepting)}
        onOpenChange={(v) => !v && setAccepting(null)}
        title={accepting ? `รับงานนี้ · ค่าหิ้ว ${baht(accepting.fee)}?` : ""}
        description={accepting ? `${accepting.title} — รับแล้วคุณเป็นผู้รับผิดชอบงานนี้ คนฝากจะชำระเงิน (ระบบถือเงินไว้) แล้วจึงเริ่มงานได้` : ""}
        confirmLabel="รับงาน"
        cancelLabel="ยังไม่รับ"
        tone="primary"
        onConfirm={async () => {
          if (!accepting) return;
          if (!(await accept.mutate(accepting.id)).ok) return;
          toast("รับงานแล้ว รอคนฝากชำระเงิน", "success");
          router.push(`/ant/jobs/${accepting.id}`);
        }}
      />
      <BidSheet task={bidding} open={Boolean(bidding)} onOpenChange={(v) => !v && setBidding(null)} />
    </>
  );
}
