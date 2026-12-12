"use client";

import { presenceOf } from "@/lib/presence";
import Link from "next/link";
import { useState } from "react";
import { ChevronRight, PencilLine, Pin, PinOff, ShieldAlert, UserRound, Users } from "lucide-react";
import { data, useMutation, type ChatThread, type UserSummary } from "@/lib/data";
import { MAX_PINNED } from "@/lib/chat";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * เมนู ⋯ ของแชท: ปักหมุด · ตั้งชื่อเล่น (ลูกค้าประจำ) · ดูโปรไฟล์
 * ใช้ทั้งในรายการแชทและหัวห้องแชท
 */
export function ChatOptionsSheet({
  thread,
  other,
  nickname,
  role,
  open,
  onOpenChange,
  onSafety,
  onMembers,
  otherLastAt,
}: {
  thread: ChatThread;
  other: UserSummary | undefined;
  /** ข้อความล่าสุดของอีกฝ่าย — สถานะออนไลน์ตรงกับหัวห้องแชท (B-51) */
  otherLastAt?: string;
  nickname: string | undefined;
  /** บทบาทของอีกฝ่าย + เรื่องที่คุยอยู่ */
  role?: { role: string; topic: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** แสดงเมนู "ความปลอดภัย" (ใช้ในห้องแชท) */
  onSafety?: () => void;
  /** ห้องกลุ่ม: เมนู "สมาชิกในกลุ่ม" (ดูรายชื่อ + ตั้งชื่อเล่นให้เพื่อน) */
  onMembers?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const pin = useMutation(data.setThreadPinned);
  const rename = useMutation(data.setNickname);
  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) setEditing(false);
  };

  const togglePin = async () => {
    const next = !thread.pinned;
    if (!(await pin.mutate(thread.id, next)).ok) return;
    toast(next ? "ปักหมุดแชทไว้บนสุดแล้ว" : "เลิกปักหมุดแล้ว", "success");
    close(false);
  };

  const save = async (value: string) => {
    if (!other) return;
    if (!(await rename.mutate(other.id, value)).ok) return;
    toast(value.trim() ? `ตั้งชื่อเล่น “${value.trim()}” แล้ว` : "ลบชื่อเล่นแล้ว", "success");
    close(false);
  };

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent>
        <div className="flex items-center gap-3 pb-1">
          {thread.group ? (
            <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-full bg-sun-100 text-sun-700">
              <Users className="size-6" />
            </span>
          ) : other ? (
            <Avatar name={other.name} tone={other.tone} src={other.avatar} verified={other.verified} />
          ) : (
            <Avatar name="?" />
          )}
          <div className="min-w-0">
            <SheetTitle className="truncate">{thread.group ? thread.title : nickname || other?.name || "ผู้ใช้"}</SheetTitle>
            <SheetDescription className="truncate">
              {thread.group ? `ตั้งค่ากลุ่ม · ${thread.participantIds.length} คน` : null}
              {!thread.group && nickname ? `ชื่อจริง ${other?.name} · ` : ""}
              {thread.group ? "" : thread.title}
            </SheetDescription>
            {other && !thread.group && presenceOf(other.id, otherLastAt ?? (thread.awaitingReply ? thread.lastAt : undefined)).label ? (
              <span
                className={`mt-1 mr-1.5 inline-flex items-center gap-1 text-xs ${presenceOf(other.id, otherLastAt ?? (thread.awaitingReply ? thread.lastAt : undefined)).online ? "font-semibold text-[#15803d]" : "text-ink-muted"}`}
              >
                <span aria-hidden className={`size-2 rounded-full ${presenceOf(other.id, otherLastAt ?? (thread.awaitingReply ? thread.lastAt : undefined)).online ? "bg-[#22c55e]" : "bg-ink/25"}`} />
                {presenceOf(other.id, otherLastAt ?? (thread.awaitingReply ? thread.lastAt : undefined)).label}
              </span>
            ) : null}
            {role && !thread.group ? <span className="mt-1 inline-block rounded-md bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">{role.role}</span> : null}
          </div>
        </div>

        {role && !thread.group ? <p className="rounded-xl bg-ink/5 px-3 py-2 text-sm text-ink-soft">{role.topic}</p> : null}

        {editing ? (
          <form
            className="flex flex-col gap-3 py-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save(draft);
            }}
          >
            <Field label="ชื่อเล่น" htmlFor="chat-nickname" hint="เห็นเฉพาะคุณ · เหมาะกับลูกค้าประจำ เช่น “พี่ต้น ข้าวแกงทุกวันพุธ”">
              <Input id="chat-nickname" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={20} autoFocus autoComplete="off" placeholder={other?.name} />
            </Field>
            <div className="flex gap-2">
              {nickname ? (
                <Button type="button" variant="secondary" className="flex-1" loading={rename.pending} onClick={() => void save("")}>
                  ลบชื่อเล่น
                </Button>
              ) : null}
              <Button type="submit" className="flex-1" loading={rename.pending} disabled={!draft.trim() || draft.trim() === nickname}>
                บันทึก
              </Button>
            </div>
          </form>
        ) : (
          <ul className="flex flex-col py-3" aria-label="ตัวเลือกแชท">
            <OptionRow
              icon={thread.pinned ? <PinOff /> : <Pin />}
              label={thread.pinned ? "เลิกปักหมุด" : "ปักหมุดแชทนี้"}
              hint={thread.pinned ? undefined : `แชทจะอยู่บนสุดเสมอ (สูงสุด ${MAX_PINNED} แชท)`}
              onClick={() => void togglePin()}
              disabled={pin.pending}
            />
            {thread.group && onMembers ? (
              <OptionRow
                icon={<Users />}
                label={`สมาชิกในกลุ่ม (${thread.participantIds.length})`}
                hint="ดูรายชื่อ และตั้งชื่อเล่นให้เพื่อน (เห็นเฉพาะคุณ)"
                onClick={() => {
                  close(false);
                  onMembers();
                }}
              />
            ) : null}
            {thread.group ? null : (
              <OptionRow
                icon={<PencilLine />}
                label={nickname ? "แก้ชื่อเล่น" : "ตั้งชื่อเล่น"}
                hint={nickname ? `ตอนนี้: ${nickname}` : "จำลูกค้าประจำได้ง่ายขึ้น เห็นเฉพาะคุณ"}
                onClick={() => {
                  setDraft(nickname ?? "");
                  setEditing(true);
                }}
                disabled={!other}
              />
            )}
            {other && !thread.group ? <OptionRow icon={<UserRound />} label="ดูโปรไฟล์" href={`/users/${other.id}`} /> : null}
            {onSafety ? (
              <OptionRow
                icon={<ShieldAlert />}
                label="ความปลอดภัย: SOS รายงาน บล็อก"
                onClick={() => {
                  close(false);
                  onSafety();
                }}
              />
            ) : null}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}

function OptionRow({ icon, label, hint, href, onClick, disabled }: { icon: React.ReactNode; label: string; hint?: string; href?: string; onClick?: () => void; disabled?: boolean }) {
  const body = (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-cream-deep text-ink-soft [&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{label}</span>
        {hint ? <span className="block truncate text-sm text-ink-muted">{hint}</span> : null}
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </>
  );
  const cls = cn("flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left outline-none hover:bg-ink/5 focus-visible:ring-4 focus-visible:ring-orange-500/30", disabled && "opacity-50");
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {body}
        </Link>
      ) : (
        <button type="button" className={cls} onClick={onClick} disabled={disabled}>
          {body}
        </button>
      )}
    </li>
  );
}
