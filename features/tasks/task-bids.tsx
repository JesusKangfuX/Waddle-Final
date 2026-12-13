"use client";

import { useState } from "react";

import { data, useMutation, useQuery, type Task, type TaskBid } from "@/lib/data";
import { baht } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { StarGlyph } from "@/components/ui/task-art";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ratingLabel } from "@/lib/rating";

/**
 * ข้อเสนอค่าหิ้วจากคนรับงาน (ฝั่งคนฝาก · งานในมอที่ยังไม่มีคนรับ · D-054)
 * เลือกข้อเสนอ = คนนั้นได้งานในราคาที่เสนอ → ชำระเงินให้ระบบถือไว้เหมือนตอนมีคนกดรับ
 */
export function TaskBids({ task }: { task: Task }) {
  const { data: users } = useQuery("users", () => data.listUsers());
  const accept = useMutation(data.acceptBid);
  const decline = useMutation(data.declineBid);
  const [confirm, setConfirm] = useState<TaskBid | null>(null);
  const active = (task.bids ?? []).filter((b) => b.status === "active").sort((a, b) => a.fee - b.fee);
  const userOf = (id: string) => users?.find((u) => u.id === id);
  const picked = confirm ? userOf(confirm.antId) : undefined;

  return (
    <section aria-labelledby="task-bids" className="flex flex-col gap-2.5">
      <div>
        <h2 id="task-bids" className="text-lg font-semibold text-ink">
          ข้อเสนอค่าหิ้ว ({active.length})
        </h2>
        <p className="text-sm text-ink-muted">
          {task.openPrice
            ? `คนรับงานเสนอค่าหิ้วมาให้เลือก (ราคาทั่วไป ~${baht(task.suggestedFee ?? 0)}) · ยังไม่เก็บเงินจนเลือกข้อเสนอ`
            : `คนรับงานกดรับราคาของคุณ (${baht(task.fee)}) ได้ทันที หรือเสนอราคาอื่นมาให้เลือก · ยังไม่เก็บเงินจนมีคนรับ`}
        </p>
      </div>
      {active.length ? (
        <ul className="flex flex-col gap-2.5">
          {active.map((b) => {
            const u = userOf(b.antId);
            const ref = task.openPrice ? (task.suggestedFee ?? b.fee) : task.fee;
            const diff = b.fee - ref;
            const refWord = task.openPrice ? "ราคาทั่วไป" : "ที่ตั้งไว้";
            return (
              <li key={b.id} className="flex flex-col gap-2.5 rounded-[22px] bg-white p-3.5 shadow-soft">
                <div className="flex items-center gap-3">
                  <Avatar name={u?.name ?? "?"} tone={u?.tone} src={u?.avatar} verified={u?.verified} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{u?.name ?? "คนรับงาน"}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-ink-muted">
                      <StarGlyph className="text-[12px]" />
                      {u ? `${ratingLabel(u.rating)} · รับงานแล้ว ${u.antJobsDone} ครั้ง` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xl font-bold tabular-nums text-ink">{baht(b.fee)}</p>
                    <p className="text-xs text-ink-muted">{diff === 0 ? `เท่า${refWord}` : diff > 0 ? `+${diff} จาก${refWord}` : `ถูกกว่า${refWord} ${-diff}`}</p>
                  </div>
                </div>
                {b.message ? <p className="rounded-xl bg-cream px-3 py-2 text-sm text-ink-soft">“{b.message}”</p> : null}
                <div className="grid grid-cols-[auto_1fr] gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={decline.pending}
                    onClick={async () => {
                      if ((await decline.mutate(task.id, b.id)).ok) toast("ปฏิเสธข้อเสนอแล้ว", "info");
                    }}
                  >
                    ปฏิเสธ
                  </Button>
                  <Button size="sm" onClick={() => setConfirm(b)}>
                    เลือกข้อเสนอนี้ · {baht(b.fee)}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[22px] bg-white p-3.5 text-sm text-ink-muted shadow-soft">
          {task.openPrice ? "ยังไม่มีข้อเสนอ — มีคนรับงานเสนอราคาเข้ามาเราจะแจ้งเตือน" : "ยังไม่มีข้อเสนอ — รอคนกดรับในราคาของคุณ หรือรอคนรับงานเสนอราคาเข้ามา"}
        </p>
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title={confirm ? `เลือกข้อเสนอ ${baht(confirm.fee)} ของ${picked?.name ?? "คนรับงาน"}?` : ""}
        description={
          confirm
            ? `ข้อเสนออื่นจะปิด และงานนี้เป็นของ${picked?.name ?? "คนรับงาน"} · ชำระ ${baht(task.itemsTotal + confirm.fee)} (DEMO) ให้ระบบถือไว้แล้วจึงเริ่มงาน`
            : ""
        }
        confirmLabel="เลือกข้อเสนอนี้"
        cancelLabel="ยังไม่เลือก"
        onConfirm={async () => {
          if (!confirm) return;
          if ((await accept.mutate(task.id, confirm.id)).ok) toast("เลือกข้อเสนอแล้ว ชำระเงินเพื่อให้เริ่มงาน", "success");
        }}
      />
    </section>
  );
}
