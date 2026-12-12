"use client";

import { useState } from "react";
import { data, useMutation, useQuery, type Task } from "@/lib/data";
import { baht } from "@/lib/format";
import { PRICE_CAP } from "@/lib/moderation";
import { toast } from "@/lib/toast";
import { BahtInput } from "@/components/ui/baht-input";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Chip } from "@/components/ui/chip";
import { Field, Input } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** ข้อเสนอค่าหิ้วของฉันที่ยังรอคนฝากตอบ (ถ้ามี) */
export function useMyBid(task?: Task | null) {
  const { data: session } = useQuery("session", () => data.getSession());
  return task?.bids?.find((b) => b.antId === session?.userId && b.status === "active");
}

/**
 * เสนอค่าหิ้ว (งานในมอ · D-054) — คนรับงานเสนอราคาอื่น + ข้อความสั้น ๆ ให้คนฝากเลือก
 * ระหว่างนี้คนอื่นยังกดรับตามราคาเดิมได้ · เสนอซ้ำ = แก้ข้อเสนอเดิม
 */
export function BidSheet({ task, open, onOpenChange }: { task: Task | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  // ข้อเสนอเดิมรู้ได้หลังโหลด session → ใส่ใน key ให้ฟอร์มเริ่มใหม่ด้วยราคา/ข้อความเดิม (ไม่หล่นไปราคาตั้งต้น)
  const mine = useMyBid(task);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>{task ? <BidForm key={`${task.id}:${mine?.fee ?? "new"}:${mine?.message ?? ""}`} task={task} mine={mine} onDone={() => onOpenChange(false)} /> : null}</SheetContent>
    </Sheet>
  );
}

const ETA_CHOICES = [10, 15, 20, 30, 45];

function BidForm({ task, mine, onDone }: { task: Task; mine?: ReturnType<typeof useMyBid>; onDone: () => void }) {
  const withdraw = useMutation(data.withdrawBid);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  // รอเสนอราคา = เริ่มที่ราคาทั่วไป · คนฝากตั้งราคาไว้ = เริ่มที่ราคานั้น +10
  // B-106: ข้อเสนอต้องไม่ต่ำกว่าค่าหิ้วขั้นต่ำ ฿10 แบบเดียวกับตอนโพสต์
  const BID_MIN = 10;
  const base = task.openPrice ? (task.suggestedFee ?? 20) : task.fee;
  const [fee, setFee] = useState(String(mine?.fee ?? (task.openPrice ? base : Math.min(PRICE_CAP, task.fee + 10))));
  // เวลาที่ไปถึง (ไม่บังคับ) — ใส่ไว้หน้าข้อความ คนฝากเห็นในการ์ดข้อเสนอ ใช้เทียบข้อเสนอได้นอกจากราคา
  const etaPrefix = /^ถึงใน ~(\d+) นาที · ?/;
  const [eta, setEta] = useState<number | null>(() => {
    const m = etaPrefix.exec(mine?.message ?? "");
    return m ? Number(m[1]) : null;
  });
  const [message, setMessage] = useState((mine?.message ?? "").replace(etaPrefix, ""));
  const [tried, setTried] = useState(false);
  const bid = useMutation(data.bidJob);
  const n = Number(fee);
  const valid = fee !== "" && Number.isInteger(n) && n >= BID_MIN && n <= PRICE_CAP;
  const same = !task.openPrice && n === task.fee;
  const error = !tried && fee !== "" ? undefined : !valid ? `ใส่ค่าหิ้ว ฿${BID_MIN}–${PRICE_CAP} (จำนวนเต็มบาท)` : same ? "เท่ากับราคาที่คนฝากตั้งไว้ — กดรับงานได้เลย" : undefined;
  const msgMax = 120 - (eta ? `ถึงใน ~${eta} นาที · `.length : 0);
  const chips = (task.openPrice ? [base - 5, base, base + 5, base + 10] : [base - 5, base + 5, base + 10, base + 20]).filter((v) => v >= BID_MIN && v <= PRICE_CAP);

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div>
        <SheetTitle>{mine ? "แก้ข้อเสนอค่าหิ้ว" : "เสนอค่าหิ้ว"}</SheetTitle>
        <SheetDescription>
          {task.openPrice
            ? `คนฝากรอข้อเสนอ · ราคาทั่วไป ~${baht(base)} · เสนอราคาที่คุณรับได้ คนฝากเลือกข้อเสนอที่ชอบ`
            : `คนฝากตั้งไว้ ${baht(task.fee)} · เสนอราคาที่คุณรับได้ คนฝากเลือกได้ว่าจะรับข้อเสนอไหน (ระหว่างนี้คนอื่นยังกดรับราคาเดิมได้)`}
        </SheetDescription>
      </div>
      <Field label="ค่าหิ้วที่เสนอ" htmlFor="bid-fee" error={error}>
        <BahtInput id="bid-fee" value={fee} onChange={setFee} aria-invalid={Boolean(error) || undefined} />
      </Field>
      <div className="-mt-2 flex flex-wrap gap-2" role="group" aria-label="ราคาที่เสนอบ่อย">
        {chips.map((v) => (
          <Chip key={v} selected={fee === String(v)} onClick={() => setFee(String(v))} className="h-9 px-3.5">
            {task.openPrice ? (v === base ? `ทั่วไป ${baht(v)}` : baht(v)) : `${v > base ? `+${v - base}` : `−${base - v}`} · ${baht(v)}`}
          </Chip>
        ))}
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-ink">
          ส่งถึงภายใน <span className="font-normal text-ink-muted">(ไม่บังคับ)</span>
        </span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="ส่งถึงภายใน">
          {ETA_CHOICES.map((m) => (
            <Chip key={m} role="radio" selected={eta === m} onClick={() => setEta(eta === m ? null : m)} className="h-9 px-3.5">
              ~{m} นาที
            </Chip>
          ))}
        </div>
      </div>
      <Field label="ข้อความถึงคนฝาก" htmlFor="bid-msg" optional hint={`${message.length}/${msgMax}`}>
        <Input id="bid-msg" value={message} maxLength={msgMax} onChange={(e) => setMessage(e.target.value)} placeholder="เช่น ของหนัก ขอเพิ่มนิดนึง" />
      </Field>
      <Button
        size="lg"
        loading={bid.pending}
        onClick={async () => {
          setTried(true);
          if (!valid || same) return;
          const res = await bid.mutate(task.id, { fee: n, message: (eta ? `ถึงใน ~${eta} นาที · ${message.trim()}` : message.trim()).replace(/ · $/, "") });
          if (!res.ok) return;
          toast(mine ? "แก้ข้อเสนอแล้ว รอคนฝากตอบ" : "ส่งข้อเสนอแล้ว รอคนฝากตอบ", "success");
          onDone();
        }}
      >
        {mine ? "บันทึกข้อเสนอ" : "ส่งข้อเสนอ"}
        {valid && !same ? ` · ${baht(n)}` : ""}
      </Button>
      {mine ? (
        <>
          <Button variant="ghost" className="-mt-2 text-red-700" onClick={() => setWithdrawOpen(true)}>
            ถอนข้อเสนอ
          </Button>
          <ConfirmDialog
            open={withdrawOpen}
            onOpenChange={setWithdrawOpen}
            title={`ถอนข้อเสนอ ${baht(mine.fee)}?`}
            description={`${task.title} — คนฝากจะไม่เห็นข้อเสนอนี้อีก · ถ้างานยังว่าง เสนอใหม่ได้`}
            confirmLabel="ถอนข้อเสนอ"
            cancelLabel="ไม่ถอน"
            onConfirm={async () => {
              if (!(await withdraw.mutate(task.id)).ok) return false;
              toast("ถอนข้อเสนอแล้ว", "info");
              onDone();
            }}
          />
        </>
      ) : null}
    </div>
  );
}
