"use client";

import { useState } from "react";
import { Copy, ExternalLink, FileText, Laptop, Link2, MapPin, RotateCcw, Send } from "lucide-react";
import { data, useMutation, type Deliverable, type Task } from "@/lib/data";
import { baht, dateTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** แยก URL (http/https เท่านั้น) ออกจากข้อความลิงก์ เช่น "https://… (ตัวอย่าง)" → url + ข้อความต่อท้าย */
function splitLink(text: string): { url?: string; rest: string } {
  const raw = text.match(/https?:\/\/\S+/i)?.[0];
  if (!raw) return { rest: text };
  try {
    const u = new URL(raw);
    if (u.protocol !== "http:" && u.protocol !== "https:") return { rest: text };
  } catch {
    return { rest: text };
  }
  return { url: raw, rest: text.replace(raw, "").trim() };
}

/** ลิงก์ไฟล์งานที่ฟรีแลนซ์ส่ง: แตะเปิดในแท็บใหม่ได้ (เฉพาะ http/https) + ปุ่มคัดลอก */
export function WorkLink({ link, className }: { link: string; className?: string }) {
  const { url, rest } = splitLink(link);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url ?? link);
      toast("คัดลอกลิงก์แล้ว", "success");
    } catch {
      toast("คัดลอกไม่ได้ — กดค้างที่ลิงก์เพื่อคัดลอกเอง", "error");
    }
  };
  return (
    <div className={className ?? "mt-1.5 flex items-center gap-2"}>
      <Link2 className="size-4 shrink-0 text-sky-700" aria-hidden />
      <p className="min-w-0 flex-1 text-sm">
        {url ? (
          <a href={url} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-sky-700 underline underline-offset-2">
            {url}
            <ExternalLink className="ml-1 inline size-3.5 align-[-2px]" aria-hidden />
            <span className="sr-only"> (เปิดในแท็บใหม่)</span>
          </a>
        ) : (
          <span className="break-all font-semibold text-ink">{link}</span>
        )}
        {url && rest ? <span className="ml-1 text-xs text-ink-muted">{rest}</span> : null}
      </p>
      <button
        type="button"
        onClick={copy}
        aria-label="คัดลอกลิงก์"
        className="press grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink-soft shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
      >
        <Copy className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** งวดที่กำลังทำ (งวดแรกที่ยังไม่โอน) */
export function currentMilestone(task: Task) {
  const ms = task.freelance?.milestones;
  if (!ms) return undefined;
  const i = ms.findIndex((m) => m.status !== "released");
  return i < 0 ? undefined : { i, m: ms[i], total: ms.length, last: i === ms.length - 1 };
}

/** รายละเอียดงานที่ตกลงกัน: สิ่งที่ลูกค้าบอก · ทำออนไลน์/นัดเจอ · รอบแก้ที่เหลือ · งวดงาน */
export function FreelanceBrief({ task }: { task: Task }) {
  const f = task.freelance;
  if (!f) return null;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <FileText className="size-5" aria-hidden /> รายละเอียดงาน
      </h2>
      {f.brief ? <p className="whitespace-pre-line text-[15px] text-ink" translate="no">{f.brief}</p> : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-xl bg-cream px-3 py-2.5 text-sm">
        <dt className="text-ink-muted">วิธีทำงาน</dt>
        <dd className="flex items-center gap-1.5 text-ink">
          {f.mode === "onsite" ? <MapPin className="size-4 shrink-0" aria-hidden /> : <Laptop className="size-4 shrink-0" aria-hidden />}
          {f.mode === "onsite" ? `นัดเจอ · ${f.place ?? "ตกลงในแชท"}${f.when ? ` · ${f.when}` : ""}` : "ทำออนไลน์ · ส่งเป็นไฟล์/ลิงก์"}
        </dd>
        {f.packageName ? (
          <>
            <dt className="text-ink-muted">แพ็กเกจ</dt>
            <dd className="text-ink">{f.packageName}</dd>
          </>
        ) : null}
        <dt className="text-ink-muted">{f.mode === "onsite" ? "นัดได้ภายใน" : "ส่งงานภายใน"}</dt>
        <dd className="text-ink">{f.days} วัน</dd>
        <dt className="text-ink-muted">ขอแก้</dt>
        <dd className="text-ink">ได้ไม่จำกัด{f.revisionNotes.length ? ` · ขอไปแล้ว ${f.revisionNotes.length} ครั้ง` : ""}</dd>
      </dl>
      {f.milestones ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-ink">แบ่งโอน {f.milestones.length} งวด · จ่ายครั้งเดียว ระบบโอนให้ฟรีแลนซ์ทีละงวดเมื่อผู้จ้างอนุมัติ</p>
          <ol className="flex flex-col gap-1.5">
            {f.milestones.map((m, i) => (
              <li key={m.title} className="flex items-center gap-2 rounded-xl bg-cream px-3 py-2 text-sm">
                <span
                  className={
                    m.status === "released"
                      ? "grid size-6 shrink-0 place-items-center rounded-full bg-grass-500 text-xs font-bold text-white"
                      : m.status === "delivered"
                        ? "grid size-6 shrink-0 place-items-center rounded-full bg-sun-400 text-xs font-bold text-ink"
                        : "grid size-6 shrink-0 place-items-center rounded-full bg-cream-deep text-xs font-bold text-ink-soft"
                  }
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 text-ink">{m.title}</span>
                <span className="font-semibold tabular-nums text-ink">{baht(m.amount)}</span>
                <span className="w-20 text-right text-xs text-ink-muted">{m.status === "released" ? "โอนแล้ว" : m.status === "delivered" ? "รอตรวจ" : "ยังไม่ส่ง"}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </Card>
  );
}

/**
 * ประวัติส่งงาน/ขอแก้ เรียงตามเวลา
 * hideLatest: การ์ดตรวจงานด้านบนโชว์งานที่ส่งล่าสุดอยู่แล้ว → ไม่ซ้ำในประวัติ (ซ่อนทั้งการ์ดถ้าไม่มีอย่างอื่นเหลือ)
 */
export function DeliveryHistory({ task, hideLatest = false }: { task: Task; hideLatest?: boolean }) {
  const f = task.freelance;
  if (!f || (!f.deliveries.length && !f.revisionNotes.length)) return null;
  const deliveries = hideLatest ? f.deliveries.slice(0, -1) : f.deliveries;
  const rows = [...deliveries.map((d, i) => ({ kind: "deliver" as const, n: i + 1, ...d })), ...f.revisionNotes.map((d, i) => ({ kind: "revise" as const, n: i + 1, ...d }))].sort((a, b) =>
    a.at.localeCompare(b.at),
  );
  if (!rows.length) return null;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="text-lg font-bold">ส่งงานและขอแก้</h2>
      <ol className="flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={`${r.kind}-${r.n}`} className={r.kind === "deliver" ? "rounded-2xl bg-grass-100/60 p-3" : "rounded-2xl bg-sun-100/70 p-3"}>
            <p className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
              <span className="flex items-center gap-1">
                {r.kind === "deliver" ? <Send className="size-3.5" aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}
                {r.kind === "deliver" ? `ส่งงานรอบที่ ${r.n}` : `ขอแก้ครั้งที่ ${r.n}`}
              </span>
              <span className="font-normal">{dateTime(r.at)}</span>
            </p>
            <p className="mt-1 text-sm text-ink" translate="no">{r.note}</p>
            {"link" in r && r.link ? <WorkLink link={r.link} /> : null}
          </li>
        ))}
      </ol>
    </Card>
  );
}

/** ฝั่งฟรีแลนซ์: ส่งงาน (สรุป + ลิงก์ไฟล์) */
export function DeliverWorkCard({ task }: { task: Task }) {
  const deliver = useMutation(data.deliverWork);
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const round = (task.freelance?.deliveries.length ?? 0) + 1;
  const cur = currentMilestone(task);
  // ลิงก์ต้องเปิดได้ (http/https) ผู้จ้างจึงแตะดูงานได้ทันที
  const linkError = link.trim() && !splitLink(link.trim()).url ? "ลิงก์ต้องขึ้นต้นด้วย https:// (คัดลอกจาก Google Drive, Figma ฯลฯ)" : undefined;
  return (
    <Card className="flex flex-col gap-3 p-4">
      <h2 className="flex items-center gap-2 text-lg font-bold">
        <Send className="size-5" aria-hidden /> {cur ? `ส่งงานงวดที่ ${cur.i + 1}/${cur.total}: ${cur.m.title}` : `ส่งงาน${round > 1 ? `รอบที่ ${round}` : ""}`}
      </h2>
      {cur ? <p className="-mt-2 text-sm text-ink-soft">เมื่อผู้จ้างอนุมัติงวดนี้ คุณจะได้ {baht(cur.m.amount)} ทันที</p> : null}
      <p className="text-sm text-ink-soft">
        {task.freelance?.mode === "onsite" ? "ทำงานเสร็จแล้ว (เช่น ถ่ายเสร็จ/สอนครบ) สรุปสั้น ๆ และแนบลิงก์ไฟล์ถ้ามี" : "สรุปสิ่งที่ส่ง และแนบลิงก์ไฟล์ (Google Drive, Figma ฯลฯ)"} · ผู้จ้างตรวจแล้วกดรับงาน เงินเข้ากระเป๋าทันที
      </p>
      <Field label="สรุปสิ่งที่ส่ง" htmlFor="deliver-note">
        <Textarea id="deliver-note" value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={400} placeholder="เช่น ส่งไฟล์โลโก้ 3 แบบ + นามบัตร" />
      </Field>
      <Field label="ลิงก์ไฟล์งาน" htmlFor="deliver-link" optional error={linkError} hint="เปิดสิทธิ์ให้คนมีลิงก์ดูได้ ผู้จ้างแตะเปิดจากหน้างานได้ทันที">
        <Input id="deliver-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://drive.google.com/…" inputMode="url" aria-invalid={Boolean(linkError)} />
      </Field>
      <Button
        size="lg"
        variant="grass"
        disabled={!note.trim() || Boolean(linkError)}
        loading={deliver.pending}
        onClick={() => setConfirmOpen(true)}
      >
        ส่งงานให้ผู้จ้างตรวจ
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        tone="primary"
        title="ส่งงานให้ผู้จ้างตรวจเลยไหม?"
        description={link.trim() ? `ลิงก์ที่ส่ง: ${link.trim()} · ส่งแล้วแก้ไม่ได้ ตรวจลิงก์ให้เปิดได้ก่อน` : "ไม่ได้แนบลิงก์ไฟล์ · ส่งแล้วแก้ไม่ได้"}
        confirmLabel="ส่งงาน"
        cancelLabel="กลับไปแก้"
        onConfirm={async () => {
          if ((await deliver.mutate(task.id, { note, link })).ok) {
            toast("ส่งงานแล้ว รอผู้จ้างตรวจ", "success");
            setNote("");
            setLink("");
          }
        }}
      />
    </Card>
  );
}

/** งานที่ส่งล่าสุด (สรุป + ลิงก์) — ให้ผู้จ้างดูก่อนกดอนุมัติ/ขอแก้ */
function LatestDelivery({ d }: { d: Deliverable }) {
  return (
    <div className="rounded-2xl bg-grass-100/60 p-3">
      <p className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-muted">
        <span className="flex items-center gap-1">
          <Send className="size-3.5" aria-hidden /> งานที่ส่งล่าสุด
        </span>
        <span className="font-normal">{dateTime(d.at)}</span>
      </p>
      <p className="mt-1 text-sm text-ink" translate="no">{d.note}</p>
      {d.link ? <WorkLink link={d.link} /> : <p className="mt-1 text-xs text-ink-muted">ไม่มีลิงก์ไฟล์ · ขอดูไฟล์งานในแชทได้</p>}
    </div>
  );
}

/** ฝั่งผู้จ้าง: อนุมัติงาน หรือ ขอแก้ (ขอแก้ได้ไม่จำกัด · D-086) */
export function ReviewWorkCard({ task, onApprove }: { task: Task; onApprove: () => void }) {
  const revise = useMutation(data.requestRevision);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const latest = task.freelance?.deliveries.at(-1);
  const cur = currentMilestone(task);
  return (
    <Card className="flex flex-col gap-3 p-4">
      <p className="text-sm text-ink-soft">
        {cur
          ? `ฟรีแลนซ์ส่งงวดที่ ${cur.i + 1}/${cur.total} “${cur.m.title}” แล้ว ดูงานด้านล่าง ถ้าโอเคกดอนุมัติ ระบบจะโอนเงินงวดนี้ ${baht(cur.m.amount)}`
          : "ฟรีแลนซ์ส่งงานแล้ว ดูงานด้านล่าง ถ้าโอเคกดอนุมัติ ระบบจะโอนเงินให้ฟรีแลนซ์ทันที"}
      </p>
      {latest ? <LatestDelivery d={latest} /> : null}
      <Button size="lg" onClick={onApprove}>
        {cur && !cur.last ? `อนุมัติงวดที่ ${cur.i + 1}` : "อนุมัติงาน"}
      </Button>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <RotateCcw aria-hidden /> ขอแก้
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <form
            className="flex flex-col gap-4 pb-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if ((await revise.mutate(task.id, note)).ok) {
                toast("ส่งคำขอแก้แล้ว ฟรีแลนซ์จะส่งงานรอบใหม่", "success");
                setOpen(false);
                setNote("");
              }
            }}
          >
            <div>
              <SheetTitle>อยากให้แก้ตรงไหน?</SheetTitle>
              <SheetDescription>ขอแก้ได้ไม่จำกัด · บอกให้ชัด ฟรีแลนซ์จะได้แก้ถูกจุด</SheetDescription>
            </div>
            <Field label="สิ่งที่อยากให้แก้" htmlFor="revise-note">
              <Textarea id="revise-note" value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={400} placeholder="เช่น ขอสีส้มเข้มขึ้น และตัวหนังสือใหญ่ขึ้นอีกนิด" />
            </Field>
            <Button type="submit" size="lg" loading={revise.pending} disabled={note.trim().length < 5}>
              ส่งคำขอแก้
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </Card>
  );
}
