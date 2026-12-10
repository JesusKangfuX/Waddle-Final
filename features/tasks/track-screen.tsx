"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Check, ChevronDown, MessageCircle, Navigation, Phone, Store } from "lucide-react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { routeProgress } from "@/components/ui/live-location";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";

/** เส้นทางจำลองบนแผนที่ (จุดรับ → จุดส่ง) — ของจริงใช้ GPS ของคนรับงานเฉพาะระหว่างทำงาน */
const ROUTE: [number, number][] = [
  [64, 330],
  [64, 262],
  [172, 262],
  [172, 176],
  [276, 176],
  [276, 92],
];
const ROUTE_M = 650;
const SPEED_M_PER_MIN = 90;

function along(t: number) {
  const segs = ROUTE.slice(1).map((p, i) => ({ a: ROUTE[i], b: p, len: Math.hypot(p[0] - ROUTE[i][0], p[1] - ROUTE[i][1]) }));
  const total = segs.reduce((s, x) => s + x.len, 0);
  let d = Math.min(1, Math.max(0, t)) * total;
  for (const s of segs) {
    if (d <= s.len) {
      const k = s.len ? d / s.len : 0;
      return { x: s.a[0] + (s.b[0] - s.a[0]) * k, y: s.a[1] + (s.b[1] - s.a[1]) * k, angle: (Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) * 180) / Math.PI + 90 };
    }
    d -= s.len;
  }
  const last = ROUTE[ROUTE.length - 1];
  return { x: last[0], y: last[1], angle: 0 };
}

const STEPS = ["รับงานแล้ว", "ซื้อของ", "กำลังมาส่ง", "ถึงแล้ว"];

function stepIndex(task: Task, t: number) {
  if (t >= 1 || ["delivered", "released"].includes(task.status)) return 3;
  if (task.status === "in_progress") return 2;
  if (t > 0.08) return 1;
  return 0;
}

/** หน้าติดตามตำแหน่งไรเดอร์ (แผนที่ + แผ่นรายละเอียด) */
export function TrackScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const antId = task?.antId;
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));
  const now = useNow(4000);
  const [open, setOpen] = useState(true);
  const [dragY, setDragY] = useState<number | null>(null);
  const openThread = useMutation(data.openThread);

  if (loading && !task) return <PageSkeleton />;
  if (!task || !ant || !["paid", "in_progress", "delivered", "released"].includes(task.status))
    return (
      <>
        <TopBar title="ติดตามคนรับงาน" backHref={`/tasks/${id}`} />
        <EmptyState goose="searching" title="ยังไม่มีตำแหน่งให้ดู" description="ดูตำแหน่งได้หลังชำระเงินและมีคนรับงานแล้ว" />
      </>
    );

  const t = now === null ? 0 : routeProgress(task, now);
  const me = along(t);
  const arrived = t >= 1;
  const left = Math.round(ROUTE_M * (1 - t));
  const eta = Math.max(1, Math.ceil(left / SPEED_M_PER_MIN));
  const step = stepIndex(task, t);
  const pts = ROUTE.map((p) => p.join(",")).join(" ");
  const fromName = task.pickup.label.split(" · ")[0];
  const qty = task.items?.reduce((s, i) => s + i.qty, 0) ?? 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ink">
      <div className="relative min-h-0 flex-1">
        <svg
          viewBox="0 0 340 400"
          role="img"
          aria-label={arrived ? "คนรับงานถึงจุดส่งแล้ว" : `คนรับงานอีกประมาณ ${left} เมตร`}
          className="absolute inset-0 block size-full bg-[#eef0f4]"
          preserveAspectRatio="xMidYMid slice"
        >
          {/* ถนนและบล็อกตึก (ภาพประกอบ) */}
          <g className="fill-white">{[40, 150, 250].flatMap((x) => [60, 150, 240, 330].map((y) => <rect key={`${x}-${y}`} x={x} y={y - 40} width="72" height="62" rx="9" />))}</g>
          <rect x="112" y="40" width="32" height="30" rx="8" className="fill-grass-100" />
          <circle cx="300" cy="300" r="22" className="fill-sky-100" />
          <polyline points={pts} fill="none" strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" className="stroke-white" />
          <polyline points={pts} fill="none" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" className="stroke-ink/25" />
          {/* ส่วนที่ไปแล้ว */}
          <polyline
            points={`${ROUTE.map((p) => p.join(",")).join(" ")}`}
            fill="none"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
            className="stroke-orange-500"
            pathLength={100}
            strokeDasharray={`${t * 100} 100`}
          />
          {/* ร้าน */}
          <g transform={`translate(${ROUTE[0][0]} ${ROUTE[0][1]})`}>
            <circle r="16" className="fill-white stroke-orange-500" strokeWidth="3" />
            <foreignObject x="-9" y="-9" width="18" height="18">
              <Store className="size-[18px] text-orange-600" aria-hidden />
            </foreignObject>
          </g>
          {/* จุดส่ง */}
          <g transform={`translate(${ROUTE[ROUTE.length - 1][0]} ${ROUTE[ROUTE.length - 1][1]})`}>
            <circle r="22" className="fill-orange-500/20" />
            <circle r="13" className="fill-orange-500 stroke-white" strokeWidth="4" />
            <circle r="4" className="fill-white" />
          </g>
          {/* ไรเดอร์ */}
          <g style={{ transform: `translate(${me.x}px, ${me.y}px)`, transition: "transform 1.2s ease-out" }}>
            <circle r="26" className="fill-ink/10" />
            <circle r="19" className="fill-ink stroke-white" strokeWidth="4" />
            <g style={{ transform: `rotate(${me.angle}deg)` }}>
              <path d="M0 -8 L7 7 L0 3 L-7 7 Z" className="fill-white" />
            </g>
          </g>
        </svg>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 pt-[calc(14px+env(safe-area-inset-top))]">
          <button
            type="button"
            aria-label="ย้อนกลับ"
            onClick={() => (window.history.length > 1 ? router.back() : router.push(`/tasks/${id}`))}
            className="press grid size-11 place-items-center rounded-full bg-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <h1 className="rounded-full bg-white/90 px-4 py-2 text-base font-semibold text-ink shadow-soft backdrop-blur">ติดตามคนรับงาน</h1>
          <span className="size-11" aria-hidden />
        </div>
        <p className="absolute left-4 right-4 top-[calc(76px+env(safe-area-inset-top))] flex items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 text-sm font-semibold text-ink shadow-soft">
          <Navigation className="size-4 shrink-0 text-orange-600" aria-hidden />
          {arrived ? "ถึงจุดส่งแล้ว · ตรวจของแล้วกด “ได้รับของแล้ว”" : `อีกประมาณ ${left} ม. · ถึงในราว ${eta} นาที`}
        </p>
      </div>

      <section
        aria-label="รายละเอียดงาน"
        className="relative z-10 -mt-5 flex shrink-0 flex-col rounded-t-[26px] bg-white px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-1.5 text-ink shadow-[0_-8px_24px_rgba(0,0,0,0.10)]"
      >
        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? "ย่อรายละเอียด" : "ดูรายละเอียด"}
          onClick={() => setOpen((v) => !v)}
          onPointerDown={(e) => setDragY(e.clientY)}
          onPointerUp={(e) => {
            if (dragY !== null && Math.abs(e.clientY - dragY) > 24) setOpen(e.clientY < dragY);
            setDragY(null);
          }}
          className="press mx-auto mb-1 flex h-6 w-24 touch-none items-center justify-center outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          <ChevronDown className={cn("size-5 text-ink-muted transition-transform", !open && "rotate-180")} aria-hidden />
        </button>

        <div className="flex items-start justify-between gap-3 px-1 pb-3 pt-1">
          <div className="min-w-0">
            <p className="text-xs text-ink-muted">รหัสงาน</p>
            <p className="truncate font-mono text-2xl font-bold tracking-wide">{task.id.toUpperCase()}</p>
          </div>
          <span className="mt-1 shrink-0 rounded-full bg-ink/5 px-3 py-1 text-xs font-semibold text-ink-soft">{arrived ? "ถึงแล้ว" : STEPS[step]}</span>
        </div>

        <ol className="flex items-center px-1 pb-3" aria-label="ขั้นของงาน">
          {STEPS.map((s, i) => (
            <li key={s} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")}>
              <span
                className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", i <= step ? "border-orange-500 bg-orange-500 text-white" : "border-line-strong text-transparent")}
                aria-label={`${s}${i <= step ? " แล้ว" : ""}`}
              >
                <Check className="size-3" strokeWidth={3.5} aria-hidden />
              </span>
              {i < STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className={cn("mx-2 h-0.5 flex-1 [background:repeating-linear-gradient(90deg,var(--c)_0_6px,transparent_6px_11px)]", i < step ? "[--c:#f7931e]" : "[--c:rgba(26,35,64,0.18)]")}
                />
              ) : null}
            </li>
          ))}
        </ol>

        <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 ease-out", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")} aria-hidden={!open}>
          <div className="min-h-0 overflow-hidden">
            <div className="flex max-h-[34dvh] flex-col gap-3 overflow-y-auto border-t border-line pb-3 pt-3">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <div>
                  <dt className="text-xs text-ink-muted">รับที่</dt>
                  <dd className="font-semibold">{fromName}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">ส่งที่</dt>
                  <dd className="font-semibold">{task.dropoff.label}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">ยอดรวม</dt>
                  <dd className="font-semibold">{baht(task.total)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">จำนวน</dt>
                  <dd className="font-semibold">{qty} ชิ้น</dd>
                </div>
              </dl>
              <p className="text-center text-[11px] text-ink-muted">ตำแหน่งจำลอง (DEMO) · ของจริงแชร์จาก GPS ของคนรับงานเฉพาะระหว่างส่ง</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-ink/5 p-2.5">
          <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{ant.name}</span>
            <span className="block truncate text-xs text-ink-muted">{arrived ? "ถึงจุดส่งแล้ว" : `อีก ${left} ม. · ราว ${eta} นาที`}</span>
          </span>
          <button
            type="button"
            aria-label={`โทรหา ${ant.name}`}
            onClick={() => toast("โทรผ่านแอป (DEMO) — เบอร์จริงไม่เปิดเผย", "info")}
            className="press grid size-11 place-items-center rounded-full bg-orange-500 text-white outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            <Phone className="size-[18px]" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={`แชทกับ ${ant.name}`}
            disabled={openThread.pending}
            onClick={async () => {
              if (task.threadId) return router.push(`/chat/${task.threadId}`);
              const res = await openThread.mutate({ userId: ant.id, title: `คุยกับ ${ant.name}` });
              if (res.ok) router.push(`/chat/${res.value}`);
            }}
            className="press grid size-11 place-items-center rounded-full bg-ink/5 text-ink outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30 disabled:opacity-60"
          >
            <MessageCircle className="size-[18px]" aria-hidden />
          </button>
        </div>
      </section>
    </div>
  );
}
