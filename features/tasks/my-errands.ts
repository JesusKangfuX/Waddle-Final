"use client";

import { data, useQuery, type ServiceRequest, type Task } from "@/lib/data";
import { isActive, todoOf } from "@/lib/status";

/** สิ่งที่ผู้ฝากต้องทำต่อ (ไม่งั้นงานเดินต่อไม่ได้) */
export type Todo = { id: string; title: string; label: string; action: string; href: string };

/**
 * ทุกอย่างที่ "ฉัน" โพสต์ไว้ในฐานะผู้ฝาก: งานฝาก + ประกาศขอยืมของ (ประกาศของเราเอง ที่คนอื่นเสนอให้ยืม)
 * ใช้ร่วมกันระหว่างหน้าแรก (แถบรอคุณทำต่อ) และหน้างานของฉัน ให้ตัวเลขตรงกันทุกที่
 * ประกาศที่เลือกข้อเสนอแล้ว (matched) จะกลายเป็นงานฝากปกติ จึงไม่แสดงซ้ำ
 */
export function useMyErrands() {
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const { data: reqs } = useQuery("my-requests", () => data.listMyRequests());
  // คีย์/ฟังก์ชันเดียวกับรายการขอยืมเดิม จะได้ใช้แคชร่วมกัน
  const { data: offers } = useQuery("all-offers", async () => {
    const list = await data.listMyRequests();
    const all = await Promise.all(list.map((r) => data.listOffers(r.id)));
    return all.flat();
  });

  const offerCount = (requestId: string) => offers?.filter((o) => o.requestId === requestId && o.status === "active").length ?? 0;
  const activeTasks = tasks?.filter((t) => isActive(t.status)) ?? [];
  const historyTasks = tasks?.filter((t) => !isActive(t.status)) ?? [];
  const activeBorrows = (reqs ?? []).filter((r) => r.status === "open");
  const pastBorrows = (reqs ?? []).filter((r) => r.status === "expired");

  const todos: Todo[] = [
    ...activeTasks.flatMap((t) => {
      const todo = todoOf(t);
      return todo ? [{ id: t.id, title: t.title, ...todo }] : [];
    }),
    ...activeBorrows.flatMap((r) => {
      const n = offerCount(r.id);
      return n ? [{ id: r.id, title: r.title, label: `มี ${n} คนเสนอให้ยืม · เลือกข้อเสนอที่ถูกใจ`, action: "ดูข้อเสนอ", href: `/request/${r.id}` }] : [];
    }),
  ];

  return {
    loaded: Boolean(tasks && reqs),
    active: merge(activeTasks, activeBorrows),
    history: merge(historyTasks, pastBorrows),
    offerCount,
    todos,
  };
}

export type ErrandRow = { kind: "task"; at: string; task: Task } | { kind: "borrow"; at: string; req: ServiceRequest };

/** รวมงานฝากกับประกาศขอยืมเป็นรายการเดียว เรียงใหม่สุดก่อน */
function merge(tasks: Task[], borrows: ServiceRequest[]): ErrandRow[] {
  return [
    ...tasks.map((task) => ({ kind: "task" as const, at: task.createdAt, task })),
    ...borrows.map((req) => ({ kind: "borrow" as const, at: req.createdAt, req })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}
