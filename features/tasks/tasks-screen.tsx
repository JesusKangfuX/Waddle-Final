"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ChevronDown, PencilLine, RotateCcw, Trash2, X } from "lucide-react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { serviceFor } from "@/lib/services";
import { isActive } from "@/lib/status";
import { toast } from "@/lib/toast";
import { useCapabilities } from "@/components/ui/access";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { RunnerFeeField, useRunnerFee } from "@/components/ui/fee-field";
import { Field, Textarea } from "@/components/ui/field";
import { revealFirstError } from "@/components/ui/form-feedback";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TaskCard } from "@/components/ui/task-card";
import { canReorder, ReorderButton } from "@/features/food/reorder-button";
import { TaskArt } from "@/components/ui/task-art";
import { MyRequestsList } from "@/features/request/request-screens";
import { MyJobPostsList } from "@/features/freelance/my-job-posts";
import { cn } from "@/lib/utils";
import { releasedMilestones } from "@/lib/money";

const isFreelance = (t: Task) => t.kind === "freelance";

/** แถบแยกหมวดย่อย (กำลังดำเนินการ / ประวัติ) — แบบปุ่มกลุ่มในพื้นครีม พร้อมจำนวน */
export function PartTabs<K extends string>({ label, parts, value, onChange }: { label: string; parts: { key: K; label: string; n: number }[]; value: K; onChange: (k: K) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="-mt-2 grid gap-1 rounded-full bg-cream-deep p-1" style={{ gridTemplateColumns: `repeat(${parts.length}, minmax(0, 1fr))` }}>
      {parts.map((x) => (
        <button
          key={x.key}
          type="button"
          role="radio"
          aria-checked={value === x.key}
          onClick={() => onChange(x.key)}
          className={cn(
            "press flex h-9 items-center justify-center gap-1 rounded-full px-1 text-xs font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
            value === x.key ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted",
          )}
        >
          <span className="truncate">{x.label}</span>
          {x.n ? <span className="shrink-0 text-ink-muted">{x.n}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** จำนวนงานใน "รอคุณทำต่อ" ที่เห็นก่อนกดดูเพิ่ม */
const TODO_PREVIEW = 2;

/** งานที่รอให้ฉันทำอะไรสักอย่าง · action = ปุ่มไปทำขั้นถัดไปเลย (D-083) */
function todoOf(t: Task): { label: string; href: string; action: string } | null {
  if (t.status === "awaiting_payment") return { label: isFreelance(t) ? "ตกลงจ้างแล้ว · จ่ายเพื่อให้เริ่มงาน" : "มีคนรับงานแล้ว · จ่ายเพื่อเริ่มงาน", href: `/checkout?task=${t.id}`, action: "ชำระเงิน" };
  if (t.status === "delivered")
    // ?do=received → หน้าติดตามงานเปิดกล่องยืนยันให้ทันที
    return isFreelance(t) ? { label: "ฟรีแลนซ์ส่งงานแล้ว", href: `/tasks/${t.id}`, action: "ตรวจงาน" } : { label: "คนรับงานส่งของแล้ว", href: `/tasks/${t.id}?do=received`, action: "ได้รับของแล้ว" };
  return null;
}

/** ปุ่มแถบท้ายการ์ด: เต็มช่อง ไม่มีมุมมน */
const STRIP = "h-12 w-full rounded-none text-base font-bold";

/** งานที่รอให้ฉันทำอะไรสักอย่าง (จ่ายเงิน / กดรับของ) → ขึ้นบนสุด · ทำแล้วจะกลับไปเรียงตามเวลาโพสต์ (ใหม่สุดก่อน) */
const needsMe = (t: Task) => t.status === "awaiting_payment" || t.status === "delivered";
const byNeedsMe = (a: Task, b: Task) => Number(needsMe(b)) - Number(needsMe(a));

const hasActions = (t: Task) => ["open", "awaiting_payment", "delivered"].includes(t.status) || Boolean(t.status === "released" && !t.review && t.antId);

/** ฟอร์มของบริการนั้น — ใช้ฝากใหม่เมื่อฝากซ้ำไม่ได้ (เช่น เวลานัดผ่านไปแล้ว) */
export function formHrefOf(t: Pick<Task, "kind" | "requestCategory">) {
  if (t.kind === "custom") return t.requestCategory ? `/request/new?category=${t.requestCategory}` : "/request/new";
  return serviceFor(t.kind).href;
}

/**
 * ฝากซ้ำ (งานหมดเวลา/ยกเลิก กลับขึ้นบอร์ดด้วยข้อมูลเดิม)
 * งานที่นัดวันเวลาไว้แล้วเวลาผ่านไปแล้ว ระบบไม่ให้ฝากซ้ำ → พาไปฟอร์มของบริการนั้นให้เลือกเวลาใหม่
 */
export function useRepost() {
  const router = useRouter();
  const repost = useMutation(data.repostTask);
  const run = async (t: Task) => {
    const res = await repost.mutate(t.id);
    if (res.ok) return true;
    const scheduled = Boolean(t.gift?.deliverAt || (t.library && t.library.startTime !== "asap"));
    if (scheduled) router.push(formHrefOf(t));
    return false;
  };
  return { run, pending: repost.pending };
}

/** ชื่อแท็บที่งานยกเลิก/หมดเวลาไปอยู่ (บุคคลทั่วไปมีแต่งานฟรีแลนซ์ ซึ่งไม่มีการรอคนรับ) */
const unclaimedTab = (outsider: boolean) => (outsider ? "ยกเลิกแล้ว" : "หมดเวลา/ยกเลิก");

/**
 * T0 งานของฉัน — งานที่ฝากและงานที่จ้างฟรีแลนซ์ทั้งหมด (การเริ่มฝากใหม่อยู่ที่ปุ่ม "+ ฝาก" / หน้า /request/new)
 * การ์ดงานแต่ละใบมีปุ่ม แก้ไขข้อมูล (ก่อนมีคนรับ) และ ยกเลิกการฝาก (ก่อนคนรับงานเริ่มงาน)
 * บุคคลทั่วไป: จ้างฟรีแลนซ์อย่างเดียว → ปุ่ม "จ้างฟรีแลนซ์" และไม่มีส่วนประกาศขอยืม
 */
export function TasksScreen() {
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const { caps, known, guest } = useCapabilities();
  const outsider = known && !guest && !caps.isKmutt;
  const viewParam = useSearchParams().get("view");
  const [view, setView] = useState<"active" | "history" | "unclaimed">(viewParam === "unclaimed" || viewParam === "history" ? viewParam : "active");
  // กำลังดำเนินการ แยกย่อย (ไม่มี "ทั้งหมด"): กำลังเดิน · หาคนรับ · ฟรีแลนซ์ · ขอยืม (D-072 → D-080)
  const [picked, setPicked] = useState<"all" | "running" | "waiting" | "posts" | "borrow" | null>(null);
  const { data: myPosts } = useQuery("my-job-posts", () => data.listMyJobPosts());
  const { data: myReqs } = useQuery("my-requests", () => data.listMyRequests());
  const openPosts = myPosts?.filter((p) => p.status === "open").length ?? 0;
  const openReqs = myReqs?.filter((r) => r.status === "open").length ?? 0;
  const [deleting, setDeleting] = useState<Task | null>(null);
  const repost = useRepost();
  const remove = useMutation(data.deleteTask);
  const [cancelling, setCancelling] = useState<Task | null>(null);
  const [editing, setEditing] = useState<Task | null>(null);
  // รอคุณทำต่อ: เห็น 2 งานแรก ที่เหลือกดลูกศรดูเพิ่ม (D-084)
  const [allTodos, setAllTodos] = useState(false);
  const cancel = useMutation(data.cancelTask);
  const active = (tasks?.filter((t) => isActive(t.status)) ?? []).sort(byNeedsMe);
  // ไม่มีคนรับ = หมดเวลา หรือยกเลิกไปก่อนจบ → ฝากซ้ำ/ลบได้ · ประวัติ = งานที่จบครบทุกขั้น (ส่งแล้ว จ่ายแล้ว)
  const unclaimed = tasks?.filter((t) => t.status === "expired" || t.status === "cancelled") ?? [];
  const history = tasks?.filter((t) => !isActive(t.status) && t.status !== "expired" && t.status !== "cancelled") ?? [];
  // มีคนรับแล้ว = กำลังเดิน · ยังไม่มีคนรับ (open) = กำลังหาคนรับงาน
  const running = active.filter((t) => t.status !== "open");
  const waiting = active.filter((t) => t.status === "open");
  const parts = [
    ...(outsider ? [] : [{ key: "all" as const, label: "ทั้งหมด", n: active.length }]),
    { key: "running" as const, label: outsider ? "กำลังทำ" : "รับแล้ว", n: running.length },
    ...(outsider ? [] : [{ key: "waiting" as const, label: "รอคนรับ", n: waiting.length }]),
    { key: "posts" as const, label: "โพสต์", n: openPosts },
    ...(outsider ? [] : [{ key: "borrow" as const, label: "ขอยืม", n: openReqs }]),
  ];
  // ค่าเริ่มต้น: กำลังเดิน ถ้าว่างเลือกหมวดแรกที่มีของ
  const part = picked ?? parts.find((x) => x.n > 0)?.key ?? (outsider ? "running" : "all");
  // ประวัติ แยกหมวด: งานในมอ · ฟรีแลนซ์ · ขอยืม (D-085)
  const histCampus = history.filter((t) => !isFreelance(t));
  const histFreelance = history.filter(isFreelance);
  const allReqs = myReqs?.filter((r) => r.status !== "removed" && r.status !== "open").length ?? 0;
  const histParts = [
    ...(outsider ? [] : [{ key: "campus" as const, label: "งานในมอ", n: histCampus.length }]),
    { key: "freelance" as const, label: "ฟรีแลนซ์", n: histFreelance.length },
    ...(outsider ? [] : [{ key: "borrow" as const, label: "ขอยืม", n: allReqs }]),
  ];
  const [histPicked, setHistPicked] = useState<(typeof histParts)[number]["key"] | null>(null);
  const histPart = histPicked ?? histParts.find((x) => x.n > 0)?.key ?? histParts[0].key;
  const items = view === "active" ? (part === "waiting" ? waiting : part === "all" ? active : running) : view === "history" ? (histPart === "freelance" ? histFreelance : histCampus) : unclaimed;
  const todos = active.flatMap((t) => {
    const todo = todoOf(t);
    return todo ? [{ task: t, ...todo }] : [];
  });
  const doneText = outsider ? "อนุมัติและโอนเงินแล้ว" : "ได้ของหรืออนุมัติงาน และโอนเงินแล้ว";

  return (
    <div className="flex flex-col gap-5 px-4 pb-4">
      <header className="flex items-end gap-3 pt-5">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold leading-tight text-ink">งานของฉัน</h1>
          <p className="mt-0.5 text-sm text-ink-muted">{outsider ? "ติดตามงานที่จ้างฟรีแลนซ์ ชำระเงิน และอนุมัติงาน" : "ติดตาม แก้ไข หรือยกเลิกงานที่ฝากไว้"}</p>
        </div>
      </header>

      {todos.length ? (
        <section aria-labelledby="todo-title" className="flex flex-col gap-2 rounded-[22px] bg-orange-50 p-3">
          <h2 id="todo-title" className="px-1 text-sm font-semibold text-orange-700">
            รอคุณทำต่อ {todos.length} งาน
          </h2>
          <ul id="todo-list" className="flex flex-col gap-1.5">
            {(allTodos ? todos : todos.slice(0, TODO_PREVIEW)).map(({ task, label, href, action }) => (
              <li key={task.id} className="flex items-center gap-2 rounded-2xl bg-white py-2 pl-2 pr-2.5 shadow-soft">
                {/* แตะชื่องาน = ดูรายละเอียด · ปุ่มขวา = ไปทำขั้นถัดไปเลย (D-083) */}
                <Link href={`/tasks/${task.id}`} className="press flex min-w-0 flex-1 items-center gap-2.5 rounded-xl text-sm outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
                  <TaskArt task={task} className="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">{task.title}</span>
                    <span className="block truncate text-xs text-ink-soft">{label}</span>
                  </span>
                </Link>
                <Button asChild size="sm" className="h-8 shrink-0 px-3 text-xs shadow-none">
                  <Link href={href} aria-label={`${action}: ${task.title}`}>
                    {action}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
          {todos.length > TODO_PREVIEW ? (
            <button
              type="button"
              aria-expanded={allTodos}
              aria-controls="todo-list"
              onClick={() => setAllTodos((v) => !v)}
              className="press mx-auto flex h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-orange-700 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              {allTodos ? "ย่อ" : `ดูอีก ${todos.length - TODO_PREVIEW} งาน`}
              <ChevronDown className={cn("size-4 transition-transform", allTodos && "rotate-180")} aria-hidden />
            </button>
          ) : null}
        </section>
      ) : null}

      <div role="radiogroup" aria-label="แสดงงาน" className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        <Chip role="radio" className="h-10 shrink-0 whitespace-nowrap px-3.5 text-[13px]" selected={view === "active"} onClick={() => setView("active")}>
          กำลังดำเนินการ{active.length ? ` (${active.length})` : ""}
        </Chip>
        <Chip role="radio" className="h-10 shrink-0 whitespace-nowrap px-3.5 text-[13px]" selected={view === "history"} onClick={() => setView("history")}>
          ประวัติ{history.length ? ` (${history.length})` : ""}
        </Chip>
        <Chip role="radio" className="h-10 shrink-0 whitespace-nowrap px-3.5 text-[13px]" selected={view === "unclaimed"} onClick={() => setView("unclaimed")}>
          {unclaimedTab(outsider)}
          {unclaimed.length ? ` (${unclaimed.length})` : ""}
        </Chip>
      </div>

      {view === "active" ? <PartTabs label="ประเภทงานที่กำลังดำเนินการ" parts={parts} value={part} onChange={setPicked} /> : null}
      {view === "history" && histParts.length > 1 ? <PartTabs label="ประเภทประวัติงาน" parts={histParts} value={histPart} onChange={setHistPicked} /> : null}

      {view === "active" && part === "posts" ? <MyJobPostsList empty /> : null}

      {view === "active" && !outsider && part === "borrow" ? (
        <section className="flex flex-col gap-2" aria-labelledby="mine-requests">
          <h2 id="mine-requests" className="text-sm font-semibold text-ink-muted">
            ประกาศขอยืมที่รอข้อเสนอ
          </h2>
          <MyRequestsList onlyActive empty />
        </section>
      ) : null}

      {(view === "active" && (part === "posts" || part === "borrow")) || (view === "history" && histPart === "borrow") ? null : (
        <section className="flex flex-col gap-2" aria-labelledby="mine-tasks">
          <h2 id="mine-tasks" className="text-sm font-semibold text-ink-muted">
            {view === "active"
              ? part === "waiting"
                ? "กำลังรอคนรับงาน"
                : part === "all"
                  ? "งานที่กำลังดำเนินการทั้งหมด"
                  : "งานที่มีคนรับแล้ว"
              : view === "history"
                ? histPart === "freelance"
                  ? "งานฟรีแลนซ์ที่อนุมัติและโอนเงินแล้ว"
                  : outsider
                    ? `งานที่สำเร็จแล้ว (${doneText})`
                    : "งานในมอที่ได้ของและโอนเงินแล้ว"
                : outsider
                  ? "งานที่ยกเลิกแล้ว — ลบออกได้ หรือกลับไปจ้างใหม่"
                  : "งานที่ไม่มีคนรับ หมดเวลา หรือยกเลิก — ฝากซ้ำหรือลบได้"}
          </h2>
          {!tasks ? (
            <ListSkeleton rows={3} />
          ) : items.length === 0 ? (
            <EmptyState
              goose="empty"
              title={
                view === "active"
                  ? part === "waiting"
                    ? "ไม่มีงานที่กำลังรอคนรับ"
                    : part === "all"
                      ? "ยังไม่มีงานที่กำลังดำเนินการ"
                      : "ยังไม่มีงานที่มีคนรับแล้ว"
                  : view === "history"
                    ? "ยังไม่มีงานที่สำเร็จ"
                    : "ไม่มีงานค้างในหมวดนี้"
              }
              description={
                view === "active"
                  ? part === "running" && waiting.length
                    ? `มี ${waiting.length} งานกำลังรอคนรับ · ดูที่ “รอคนรับ”`
                    : outsider
                      ? "เลือกฟรีแลนซ์จากผลงาน คุยรายละเอียดในแชท แล้วตกลงจ้างได้เลย"
                      : "กดปุ่มด้านล่าง หรือปุ่ม + ตรงกลางเมนู เพื่อเริ่มฝากงาน"
                  : view === "history"
                    ? `งานที่${doneText}จะอยู่ที่นี่`
                    : outsider
                      ? "งานที่ยกเลิกจะมาอยู่ที่นี่"
                      : "งานที่หมดเวลาหรือยกเลิกจะมาอยู่ที่นี่ ให้ฝากซ้ำหรือลบได้"
              }
              action={view === "active" ? <Button asChild>{outsider ? <Link href="/freelance">หาฟรีแลนซ์</Link> : <Link href="/request/new">ฝากอะไรสักอย่าง</Link>}</Button> : undefined}
            />
          ) : (
            <div className="flex flex-col gap-3">
              {items.map((t) => (
                <TaskCard
                  key={t.id}
                  task={t}
                  href={`/tasks/${t.id}`}
                  footerFlush={view === "unclaimed"}
                  footer={
                    view === "unclaimed" ? (
                      <div className="relative grid grid-cols-2">
                        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-line" />
                        {isFreelance(t) ? (
                          // งานฟรีแลนซ์ไม่มีบอร์ดรอคนรับ → จ้างใหม่จากหน้าบริการ (ไม่ใช่ฝากซ้ำ)
                          <Button asChild size="sm" variant="ghost" className={STRIP + " bg-orange-100 text-orange-800 hover:bg-orange-200"}>
                            <Link href={t.freelance?.gigId ? `/freelance/${t.freelance.gigId}` : "/freelance"} aria-label={`จ้างอีกครั้ง: ${t.title}`}>
                              <RotateCcw aria-hidden /> จ้างอีกครั้ง
                            </Link>
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            className={STRIP + " bg-orange-100 text-orange-800 hover:bg-orange-200"}
                            loading={repost.pending}
                            aria-label={`ฝากซ้ำ: ${t.title}`}
                            onClick={async () => {
                              if (!(await repost.run(t))) return;
                              toast("ฝากซ้ำแล้ว งานกลับขึ้นบอร์ดรอคนรับ", "success");
                              setView("active");
                            }}
                          >
                            <RotateCcw aria-hidden /> ฝากซ้ำ
                          </Button>
                        )}
                        {/* มีงวดที่โอนแล้วหรือมีข้อพิพาท = มีประวัติเงิน ลบไม่ได้ (D-130 · B-08) */}
                        {releasedMilestones(t) > 0 || t.dispute ? null : (
                          <Button size="sm" variant="ghost" className={STRIP + " bg-red-100 text-red-700 hover:bg-red-200"} onClick={() => setDeleting(t)} aria-label={`ลบ: ${t.title}`}>
                            <Trash2 aria-hidden /> ลบ
                          </Button>
                        )}
                      </div>
                    ) : view === "history" ? (
                      (t.status === "released" && !t.review) || canReorder(t) ? (
                        <HistoryFooter task={t} />
                      ) : undefined
                    ) : hasActions(t) ? (
                      <TaskActions task={t} onEdit={() => setEditing(t)} onCancel={() => setCancelling(t)} />
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
        </section>
      )}

      {view === "history" && !outsider && histPart === "borrow" ? (
        <section className="flex flex-col gap-2" aria-labelledby="mine-all-requests">
          <h2 id="mine-all-requests" className="text-sm font-semibold text-ink-muted">
            ประกาศขอยืมทั้งหมด
          </h2>
          <MyRequestsList closedOnly />
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelling)}
        onOpenChange={(v) => !v && setCancelling(null)}
        title={cancelling && isFreelance(cancelling) ? "ยกเลิกการจ้างงานนี้?" : "ยกเลิกการฝากงานนี้?"}
        description={
          cancelling
            ? `${cancelling.title} — ${"ยังไม่มีการเก็บเงิน"} · ยกเลิกแล้วงาน${
                isFreelance(cancelling) ? "" : "จะหายจากบอร์ดและ"
              }ไปอยู่ในแท็บ “${unclaimedTab(outsider)}”${isFreelance(cancelling) ? " ลบออกได้" : " ฝากซ้ำหรือลบได้"}`
            : ""
        }
        confirmLabel={cancelling && isFreelance(cancelling) ? "ยกเลิกการจ้าง" : "ยกเลิกการฝาก"}
        cancelLabel="ไม่ยกเลิก"
        tone="danger"
        onConfirm={async () => {
          if (!cancelling) return;
          if ((await cancel.mutate(cancelling.id)).ok) toast(isFreelance(cancelling) ? "ยกเลิกการจ้างแล้ว" : "ยกเลิกการฝากแล้ว", "success");
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(v) => !v && setDeleting(null)}
        title="ลบงานนี้ออกจากรายการ?"
        description={deleting ? `${deleting.title} — ลบแล้วเรียกคืนไม่ได้${isFreelance(deleting) ? "" : " ถ้ายังอยากหาคนทำให้กด “ฝากซ้ำ” แทน"}` : ""}
        confirmLabel="ลบ"
        cancelLabel="ไม่ลบ"
        tone="danger"
        onConfirm={async () => {
          if (!deleting) return;
          if ((await remove.mutate(deleting.id)).ok) toast("ลบงานแล้ว", "success");
        }}
      />
      {editing ? <EditTaskSheet key={editing.id} task={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

/**
 * แถวปุ่มใต้การ์ดงาน — ปุ่มของขั้นที่คนฝากต้องทำ + ยกเลิกวางข้างกัน
 * รอรับ: แก้ไข + ยกเลิก · รอจ่าย: ชำระเงิน + ยกเลิก · จ่ายแล้วยกเลิกไม่ได้ · ส่งของแล้ว: ได้รับของ/ตรวจงาน · จบงาน: รีวิว
 */
function TaskActions({ task: t, onEdit, onCancel }: { task: Task; onEdit: () => void; onCancel: () => void }) {
  const freelance = isFreelance(t);
  const todo = todoOf(t);
  const review = t.status === "released" && !t.review && t.antId;
  const cancelBtn = (
    <Button
      size="sm"
      variant="secondary"
      className="border-red-100 bg-red-100 text-red-700 hover:bg-red-100"
      onClick={onCancel}
      aria-label={`${freelance ? "ยกเลิกการจ้าง" : "ยกเลิกการฝาก"}: ${t.title}`}
    >
      <X aria-hidden /> ยกเลิก
    </Button>
  );
  if (t.status === "open")
    return (
      <div className="grid grid-cols-2 gap-2">
        {cancelBtn}
        <Button size="sm" variant="soft" onClick={onEdit} aria-label={`แก้ไขข้อมูล: ${t.title}`}>
          <PencilLine aria-hidden /> แก้ไขข้อมูล
        </Button>
      </div>
    );
  if (t.status === "awaiting_payment")
    return (
      <div className={freelance ? "grid grid-cols-[auto_1fr] gap-2" : "grid grid-cols-1 gap-2"}>
        {freelance ? cancelBtn : null}
        <Button asChild size="sm">
          <Link href={`/checkout?task=${t.id}`}>ชำระเงิน (DEMO) · {baht(t.total)}</Link>
        </Button>
      </div>
    );
  if (todo)
    return (
      <div className="grid grid-cols-2 gap-2">
        <Button asChild size="sm" variant="soft">
          <Link href={`/tasks/${t.id}`} aria-label={`ดูรายละเอียด: ${t.title}`}>
            ดูรายละเอียด
          </Link>
        </Button>
        <Button asChild size="sm" className="bg-[#3f9552] text-white shadow-none hover:bg-[#3f9552]/90">
          <Link href={todo.href} aria-label={`${todo.action}: ${t.title}`}>
            {todo.action}
          </Link>
        </Button>
      </div>
    );
  if (review)
    return (
      <Button asChild size="sm" variant="secondary" className="w-full">
        <Link href={`/tasks/${t.id}/review`}>{freelance ? "รีวิวฟรีแลนซ์" : "รีวิวคนรับงาน"}</Link>
      </Button>
    );
  return null;
}

/** ท้ายการ์ดในประวัติ: ปุ่มรีวิว (ดูผู้รับผิดชอบงานในหน้ารายละเอียด) */
function HistoryFooter({ task: t }: { task: Task }) {
  const review = t.status === "released" && !t.review;
  return (
    <div className="flex gap-2">
      {review ? (
        <Button asChild size="sm" variant="soft" className="min-w-0 flex-1">
          <Link href={`/tasks/${t.id}/review`}>{isFreelance(t) ? "รีวิวฟรีแลนซ์" : "รีวิวคนรับงาน"}</Link>
        </Button>
      ) : null}
      <ReorderButton task={t} size="sm" className="min-w-0 flex-1" />
    </div>
  );
}

/** แก้ไขข้อมูลงานที่ยังไม่มีคนรับ: รายละเอียด ค่าหิ้ว จุดส่ง (ใช้ทั้งในรายการงานและหน้างาน) */
export function EditTaskSheet({ task, onClose }: { task: Task; onClose: () => void }) {
  const [note, setNote] = useState(task.note ?? "");
  const runner = useRunnerFee(task.suggestedFee ?? (task.openPrice ? 20 : task.fee), { fixed: !task.openPrice, value: task.openPrice ? undefined : task.fee });
  const [pointId, setPointId] = useState(task.dropoff.pointId ?? "");
  const [tried, setTried] = useState(false);
  const save = useMutation(data.updateTask);

  return (
    <Sheet open onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        <SheetTitle>แก้ไขข้อมูลงาน</SheetTitle>
        <SheetDescription>
          {task.title} · แก้ได้จนกว่าจะมีคนรับงาน · บันทึกแล้วงานขึ้นป้าย “แก้ไขแล้ว”{task.bids?.some((b) => b.status === "active") ? " และข้อเสนอค่าหิ้วเดิมจะถูกปิด" : ""}
        </SheetDescription>
        <form
          className="flex flex-col gap-4 py-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setTried(true);
            if (!runner.ok) return revealFirstError("ค่าหิ้วยังไม่ถูกต้อง — ดูช่องที่ขึ้นตัวแดง");
            const res = await save.mutate(task.id, { note, fee: runner.fee, dropoffPointId: pointId || undefined });
            if (!res.ok) return;
            toast("บันทึกการแก้ไขแล้ว", "success");
            onClose();
          }}
        >
          <Field label="รายละเอียด / หมายเหตุถึงคนรับงาน" htmlFor="et-note" optional>
            <Textarea id="et-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={400} className="min-h-24" />
          </Field>
          <RunnerFeeField id="et-fee" fee={runner} tried={tried} basis={task.itemsTotal ? `ค่าของ ${baht(task.itemsTotal)} คิดแยก` : undefined} />
          {task.dropoff.pointId ? <PickupPointPicker id="et-point" value={pointId} onChange={setPointId} label="ส่งที่" /> : null}
          <Button type="submit" size="lg" loading={save.pending}>
            บันทึก
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
