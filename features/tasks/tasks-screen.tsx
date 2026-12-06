"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, BookCopy, ChevronRight, Plus } from "lucide-react";
import type { ServiceRequest } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { timeLeft } from "@/lib/requests";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TaskCard } from "@/components/ui/task-card";
import { Thumb } from "@/components/ui/thumb-art";
import { useMyErrands, type Todo } from "@/features/tasks/my-errands";

/**
 * T0 งานของฉัน — ทุกอย่างที่ฉันโพสต์ไว้ในฐานะผู้ฝาก อยู่ในรายการเดียว
 * (งานฝาก + ประกาศขอยืมของของเราเอง) · สิ่งที่รอเราทำขึ้นบนสุด · ลิงก์เก่า /tasks?tab=mine ยังใช้ได้
 */
export function TasksScreen() {
  const { loaded, active, history, offerCount, todos } = useMyErrands();
  const [view, setView] = useState<"active" | "history">("active");
  const rows = view === "active" ? active : history;

  return (
    <div className="flex flex-col gap-5 px-4 pb-6 pt-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-semibold leading-tight text-ink">งานของฉัน</h1>
          <p className="text-sm text-ink-muted">ติดตามทุกงานที่ฝากไว้</p>
        </div>
        <Button asChild size="sm">
          <Link href="/request/new">
            <Plus aria-hidden /> ฝากงานใหม่
          </Link>
        </Button>
      </header>

      {todos.length ? <TodoList todos={todos} /> : null}

      <div role="radiogroup" aria-label="แสดงงาน" className="flex gap-2">
        <Chip role="radio" selected={view === "active"} onClick={() => setView("active")}>
          กำลังดำเนินการ{active.length ? ` (${active.length})` : ""}
        </Chip>
        <Chip role="radio" selected={view === "history"} onClick={() => setView("history")}>
          ประวัติ{history.length ? ` (${history.length})` : ""}
        </Chip>
      </div>

      <section className="flex flex-col gap-2" aria-labelledby="mine-tasks">
        <h2 id="mine-tasks" className="text-sm font-semibold text-ink-muted">
          {view === "active" ? "งานที่กำลังเดิน" : "งานที่จบแล้ว"}
        </h2>
        {!loaded ? (
          <ListSkeleton rows={3} />
        ) : rows.length === 0 ? (
          <EmptyState
            goose="empty"
            title={view === "active" ? "ยังไม่มีงานที่กำลังเดิน" : "ยังไม่มีประวัติ"}
            description={view === "active" ? "ฝากอะไรก็ได้ในมอ มีคนรับก่อนแล้วค่อยจ่าย" : "งานที่เสร็จ ยกเลิก หรือหมดเวลาจะอยู่ที่นี่"}
            action={
              view === "active" ? (
                <Button asChild>
                  <Link href="/request/new">ฝากงานเลย</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            {rows.map((row) =>
              row.kind === "borrow" ? (
                <BorrowCard key={row.req.id} req={row.req} offers={offerCount(row.req.id)} />
              ) : (
                <TaskCard
                  key={row.task.id}
                  task={row.task}
                  href={`/tasks/${row.task.id}`}
                  footer={
                    row.task.status === "awaiting_payment" ? (
                      <Button asChild size="sm" className="w-full">
                        <Link href={`/checkout?task=${row.task.id}`}>ชำระเงิน (DEMO)</Link>
                      </Button>
                    ) : row.task.status === "released" && !row.task.review && row.task.antId ? (
                      <Button asChild size="sm" variant="secondary" className="w-full">
                        <Link href={`/tasks/${row.task.id}/review`}>รีวิวมด</Link>
                      </Button>
                    ) : undefined
                  }
                />
              ),
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/**
 * ประกาศขอยืมของ "ของเราเอง" แสดงเป็นงานหนึ่งในรายการ (หน้าตาเดียวกับการ์ดงาน)
 * ยังไม่มีคนเสนอ = รอคนเสนอให้ยืม · มีข้อเสนอแล้ว = ปุ่มเลือกข้อเสนอ · เลือกแล้วจะกลายเป็นงานฝากปกติ
 */
function BorrowCard({ req, offers }: { req: ServiceRequest; offers: number }) {
  const open = req.status === "open";
  return (
    <Card className="overflow-hidden">
      <Link href={`/request/${req.id}`} className="flex items-start gap-3 p-4 outline-none hover:bg-cream/60">
        <Thumb icon={BookCopy} tone="red" size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-bold text-ink">{req.title}</p>
            {open ? (
              <Badge tone={offers ? "orange" : "sky"} className="shrink-0">
                {offers ? `${offers} ข้อเสนอ` : "รอคนเสนอ"}
              </Badge>
            ) : (
              <Badge className="shrink-0">หมดเวลา</Badge>
            )}
          </div>
          <p className="text-sm text-ink-muted">
            ขอยืมของ · {timeAgo(req.createdAt)}
            {open ? ` · ${timeLeft(req.expiresAt)}` : ""}
          </p>
          <p className="mt-1 text-xs text-ink-soft">{open ? "คนที่มีของจะเสนอค่ายืมมาให้คุณเลือก" : "ไม่มีใครเสนอทันเวลา · ประกาศใหม่ได้"}</p>
        </div>
        <ChevronRight className="mt-1 size-5 shrink-0 text-ink-muted" aria-hidden />
      </Link>
      {open && offers ? (
        <div className="border-t border-line px-4 py-3">
          <Button asChild size="sm" className="w-full">
            <Link href={`/request/${req.id}`}>เลือกข้อเสนอ ({offers})</Link>
          </Button>
        </div>
      ) : null}
    </Card>
  );
}

/** สิ่งที่รอเราทำต่อ — เด่นที่สุดในหน้า เพราะงานเดินต่อไม่ได้ถ้าเราไม่กด */
function TodoList({ todos }: { todos: Todo[] }) {
  return (
    <section aria-labelledby="todo-title" className="flex flex-col gap-2 rounded-[22px] border border-orange-100 bg-orange-50 p-3">
      <h2 id="todo-title" className="flex items-center gap-1.5 text-sm font-semibold text-orange-700">
        <BellRing className="size-4 motion-safe:animate-wiggle" aria-hidden />
        รอคุณทำต่อ {todos.length} งาน
      </h2>
      <ul className="flex flex-col gap-1.5">
        {todos.map((t) => (
          <li key={t.id}>
            <Link href={t.href} className="press flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm shadow-pop-sm outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{t.title}</span>
                <span className="block truncate text-xs text-ink-soft">{t.label}</span>
              </span>
              <span className="shrink-0 rounded-full bg-orange-500 px-3 py-1 text-xs font-semibold text-ink">{t.action}</span>
              <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
