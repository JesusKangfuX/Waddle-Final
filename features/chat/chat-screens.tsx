"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Mic, MoreHorizontal, Phone, Pin, SendHorizontal, ShieldAlert, Trash2, TriangleAlert } from "lucide-react";
import { data, useMutation, useQuery, type ChatThread, type Offer, type Task, type UserSummary } from "@/lib/data";
import { canCall, displayName, groupMessages, MAX_VOICE_SEC, otherOf, voiceLength } from "@/lib/chat";
import { detectContact } from "@/lib/moderation";
import { REQUEST_STATUS_META } from "@/lib/requests";
import { isClosed } from "@/lib/status";
import { baht, clock, dateTime, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { SafetyActions } from "@/components/ui/safety-actions";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-tracker";
import { TopBar } from "@/components/ui/top-bar";
import { ChatOptionsSheet } from "@/features/chat/chat-options";
import { useVoiceRecorder, VoiceMessage } from "@/features/chat/voice";
import { OfferCard } from "@/features/request/offer-card";
import { OfferFormSheet } from "@/features/request/offer-form";
import { cn } from "@/lib/utils";

/** C1 รายการแชท (ทุกห้องผูกกับงานหรือประกาศ) — ⋯ ปักหมุด/ตั้งชื่อเล่น */
export function ChatListScreen() {
  const { data: threads, loading } = useQuery("threads", () => data.listThreads());
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const [menuId, setMenuId] = useState<string | null>(null);
  const menuThread = threads?.find((t) => t.id === menuId);
  const menuOther = menuThread ? otherOf(menuThread, users, me?.id) : undefined;
  const pinned = threads?.filter((t) => t.pinned) ?? [];
  const rest = threads?.filter((t) => !t.pinned) ?? [];

  const list = (items: ChatThread[], label: string) => (
    <section aria-label={label} className="flex flex-col gap-2">
      {pinned.length ? <h2 className="px-1 text-sm font-semibold text-ink-muted">{label}</h2> : null}
      <ul className="flex flex-col gap-2">
        {items.map((t) => (
          <ThreadRow key={t.id} thread={t} other={otherOf(t, users, me?.id)} nickname={session?.nicknames[otherOf(t, users, me?.id)?.id ?? ""]} onMenu={() => setMenuId(t.id)} />
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <TopBar title="แชท" hideBack subtitle="คุยได้เฉพาะเรื่องงานหรือประกาศ" />
      <div className="flex flex-col gap-5 px-4">
        {loading && !threads ? (
          <ListSkeleton rows={4} />
        ) : threads && threads.length > 0 ? (
          <>
            {pinned.length ? list(pinned, "ปักหมุดไว้") : null}
            {rest.length ? list(rest, "แชททั้งหมด") : null}
          </>
        ) : (
          <EmptyState goose="empty" title="ยังไม่มีแชท" description="แชทจะเปิดเองเมื่อมดรับงาน หรือเมื่อคุณทักผู้ขาย" />
        )}
      </div>
      {menuThread ? (
        <ChatOptionsSheet
          thread={menuThread}
          other={menuOther}
          nickname={menuOther ? session?.nicknames[menuOther.id] : undefined}
          open
          onOpenChange={(v) => !v && setMenuId(null)}
        />
      ) : null}
    </>
  );
}

function ThreadRow({ thread: t, other, nickname, onMenu }: { thread: ChatThread; other: UserSummary | undefined; nickname?: string; onMenu: () => void }) {
  const name = nickname || other?.name || "ผู้ใช้";
  return (
    <li className={cn("flex items-center rounded-xl border bg-white", t.pinned ? "border-orange-100" : "border-line")}>
      <Link href={`/chat/${t.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-l-xl p-3 pr-1 outline-none hover:bg-ink/[0.02] focus-visible:ring-4 focus-visible:ring-orange-500/30">
        {other ? <Avatar name={other.name} tone={other.tone} src={other.avatar} /> : <Avatar name="?" />}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {t.pinned ? <Pin className="size-3.5 shrink-0 fill-orange-500 text-orange-700" aria-label="ปักหมุดไว้" /> : null}
            <span className="truncate font-bold text-ink">{name}</span>
            <Badge size="sm" tone={t.taskId ? "orange" : t.requestId ? "grass" : "sky"} className="shrink-0">
              {t.taskId ? "งาน" : t.requestId ? "ข้อเสนอ" : "ตลาด/ประกาศ"}
            </Badge>
          </span>
          <span className="block truncate text-sm text-ink-muted">
            {nickname ? `${other?.name} · ` : ""}
            {t.title}
          </span>
          <span className={cn("block truncate text-sm", t.unread ? "font-semibold text-ink" : "text-ink-soft")}>{t.lastMessage}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-xs text-ink-muted">{timeAgo(t.lastAt)}</span>
          {t.unread ? (
            <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">
              {t.unread}
              <span className="sr-only"> ข้อความใหม่</span>
            </span>
          ) : null}
        </span>
      </Link>
      <IconButton aria-label={`ตัวเลือกแชทกับ ${name} เรื่อง ${t.title}`} size="icon-sm" className="mr-1" icon={<MoreHorizontal />} onClick={onMenu} />
    </li>
  );
}

/** เวลาคั่นกลางแชท: วันนี้แสดงแค่เวลา วันอื่นแสดงวันที่ด้วย */
function dividerLabel(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString() ? clock(iso) : dateTime(iso);
}

/** เบอร์ของอีกฝ่ายในงานนี้ (เดโม: เบอร์ตัวอย่าง) */
function phoneOf(task: Task | null | undefined, other: UserSummary | undefined, meId: string | undefined) {
  if (task && task.antId === meId) return task.contactPhone;
  return other?.phone;
}

/** C2 ห้องแชท: หัวโปรไฟล์ + โทร + ⋯ · ข้อความรวบกลุ่มแบบ IG · พิมพ์/อัดเสียง */
export function ChatThreadScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: thread, loading } = useQuery(`thread:${id}`, () => data.getThread(id));
  const { data: messages } = useQuery(`messages:${id}`, () => data.listMessages(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const taskId = thread?.taskId;
  const { data: task } = useQuery(taskId ? `task:${taskId}` : null, () => data.getTask(taskId ?? ""));
  const requestId = thread?.requestId;
  const { data: req } = useQuery(requestId ? `request:${requestId}` : null, () => data.getRequest(requestId ?? ""));
  const { data: offers } = useQuery(requestId ? `offers:${requestId}` : null, () => data.listOffers(requestId ?? ""));
  const [text, setText] = useState("");
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const [editOffer, setEditOffer] = useState<Offer | null>(null);
  const send = useMutation(data.sendMessage);
  const sendVoice = useMutation(data.sendVoiceMessage);
  const block = useMutation(data.blockUser);
  const accept = useMutation(data.acceptOffer);
  const simAccept = useMutation(data.simulateRequesterAccept);
  const contactKind = detectContact(text);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recorder = useVoiceRecorder((v) => {
    if (thread) void sendVoice.mutate(thread.id, v);
  }, MAX_VOICE_SEC);

  useEffect(() => {
    if (thread?.unread) void data.markThreadRead(thread.id);
  }, [thread]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages?.length]);

  if (loading && !thread) return <PageSkeleton />;
  if (!thread) return <EmptyState goose="error" title="ไม่พบห้องแชทนี้" />;
  const other = otherOf(thread, users, me?.id);
  const nickname = other ? session?.nicknames[other.id] : undefined;
  const name = displayName(other, session?.nicknames);
  const nameOf = (userId: string) => displayName(users?.find((u) => u.id === userId), session?.nicknames);
  const callable = canCall(thread, task);
  const phone = phoneOf(task, other, me?.id);
  const rows = groupMessages(messages ?? []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    // ไม่ผ่านการคัดกรอง → คืนข้อความให้แก้ (toast บอกเหตุผลแล้ว)
    if (!(await send.mutate(thread.id, body)).ok) setText(body);
  };

  const callBlockedReason = !thread.taskId
    ? "ห้องนี้ยังไม่ได้ผูกกับงานที่ชำระเงิน คุยผ่านแชทหรือส่งข้อความเสียง แล้วนัดเจอที่จุดนัดรับเท่านั้น เพื่อความเป็นส่วนตัวของทั้งสองฝ่าย"
    : task && isClosed(task.status)
      ? "งานนี้จบแล้ว ปิดการโทรเพื่อความเป็นส่วนตัว ถ้ามีปัญหาใช้ปุ่มความปลอดภัย"
      : "เบอร์โทรเปิดให้หลังผู้ฝากชำระเงิน (เงินพักกลาง) — ระหว่างนี้คุยผ่านแชทหรือส่งข้อความเสียงได้";

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex min-h-16 items-center gap-0.5 border-b border-line bg-cream/95 px-1.5 py-2 backdrop-blur supports-[backdrop-filter]:bg-cream/85">
        <IconButton
          aria-label="ย้อนกลับ"
          icon={<ChevronLeft className="size-6" strokeWidth={2.2} />}
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/chat"))}
        />
        <Link
          href={other ? `/users/${other.id}` : "/chat"}
          aria-label={`ดูโปรไฟล์ ${name}`}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl py-1 pr-1 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
        >
          {other ? <Avatar name={other.name} tone={other.tone} src={other.avatar} verified={other.verified} size="sm" /> : <Avatar name="?" size="sm" />}
          <span className="min-w-0">
            <span className="flex items-center gap-1">
              <span className="truncate font-bold leading-tight text-ink">{name}</span>
              {thread.pinned ? <Pin className="size-3.5 shrink-0 fill-orange-500 text-orange-700" aria-label="ปักหมุดไว้" /> : null}
            </span>
            <span className="block truncate text-xs text-ink-muted">
              {nickname ? `${other?.name} · ` : ""}
              {thread.title}
            </span>
          </span>
        </Link>
        <IconButton
          aria-label={`โทรหา ${name}`}
          size="icon-sm"
          variant={callable ? "soft" : "ghost"}
          icon={<Phone />}
          onClick={() => setCallOpen(true)}
        />
        <IconButton aria-label="ความปลอดภัย: SOS รายงาน บล็อก" size="icon-sm" icon={<ShieldAlert />} onClick={() => setSafetyOpen(true)} />
        <IconButton aria-label="ตัวเลือกแชท" size="icon-sm" icon={<MoreHorizontal />} onClick={() => setMenuOpen(true)} />
      </header>

      {req && !task ? (
        <div className="px-4 pt-2">
          <Card asChild interactive tone="cream">
            <Link href={req.requesterId === me?.id ? `/request/${req.id}` : "/ant"} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">คำขอ: {req.title}</span>
                <span className="text-xs text-ink-soft">ตกลงราคาด้วยการ์ดข้อเสนอเท่านั้น</span>
              </span>
              <Badge tone={REQUEST_STATUS_META[req.status].tone} size="sm">
                {REQUEST_STATUS_META[req.status].label}
              </Badge>
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </Card>
        </div>
      ) : null}
      {task ? (
        <div className="px-4 pt-2">
          <Card asChild interactive tone="orange">
            <Link href={task.antId === me?.id ? `/ant/jobs/${task.id}` : `/tasks/${task.id}`} className="flex items-center gap-3 px-4 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{task.title}</span>
                <span className="text-xs text-ink-soft">แตะเพื่อดูสถานะงาน</span>
              </span>
              <StatusBadge status={task.status} />
              <ChevronRight className="size-5 shrink-0" aria-hidden />
            </Link>
          </Card>
        </div>
      ) : null}

      <div role="log" aria-live="polite" aria-label="ข้อความ" className="flex flex-1 flex-col px-4 pb-3 pt-1">
        {rows.map(({ message: m, joinPrev, joinNext, divider }) => {
          const mine = m.senderId === me?.id;
          const sep = divider ? <p className="mb-1 mt-4 text-center text-xs font-medium text-ink-muted">{dividerLabel(m.at)}</p> : null;

          if (m.senderId === "system")
            return (
              <Fragment key={m.id}>
                {sep}
                <p className="mx-auto mt-3 max-w-[85%] rounded-full bg-cream-deep px-3 py-1 text-center text-xs font-medium text-ink-soft">{m.text}</p>
              </Fragment>
            );

          if (m.offerId) {
            const o = offers?.find((x) => x.id === m.offerId);
            if (!o) return null;
            const iAmRequester = req?.requesterId === me?.id;
            return (
              <Fragment key={m.id}>
                {sep}
                <div className={cn("mt-3 flex w-[88%] flex-col gap-1", mine ? "self-end" : "self-start")}>
                  <p className="px-1 text-xs font-medium text-ink-muted">{mine ? "ข้อเสนอของคุณ" : `ข้อเสนอจาก ${nameOf(m.senderId)}`}</p>
                  <OfferCard offer={o} ant={users?.find((u) => u.id === o.antId)} mode={iAmRequester ? "requester" : "plain"} onAccept={() => setConfirm(o)} />
                  {!iAmRequester && o.antId === me?.id && o.status === "active" ? (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => setEditOffer(o)}>
                        แก้ราคา
                      </Button>
                      <Button
                        size="sm"
                        variant="soft"
                        className="flex-1"
                        loading={simAccept.pending}
                        onClick={async () => {
                          const res = await simAccept.mutate(o.id);
                          if (res.ok) {
                            toast("ผู้ฝากยอมรับข้อเสนอแล้ว รอผู้ฝากชำระเงิน", "success");
                            router.push(`/ant/jobs/${res.value}`);
                          }
                        }}
                      >
                        DEMO: ผู้ฝากกดยอมรับ
                      </Button>
                    </div>
                  ) : null}
                  <span className="px-1 text-xs text-ink-muted">{clock(m.at)}</span>
                </div>
              </Fragment>
            );
          }

          const sender = users?.find((u) => u.id === m.senderId);
          const firstOfGroup = !joinPrev;
          return (
            <Fragment key={m.id}>
              {sep}
              {!mine && firstOfGroup ? <p className="mb-1 mt-3 pl-10 text-xs font-semibold text-ink-soft">{nameOf(m.senderId)}</p> : null}
              <div className={cn("flex items-start gap-2", mine ? "justify-end" : "justify-start", joinPrev ? "mt-0.5" : mine ? "mt-3" : "mt-0")}>
                {!mine ? (
                  <span className="w-8 shrink-0" aria-hidden>
                    {firstOfGroup ? sender ? <Avatar name={sender.name} tone={sender.tone} src={sender.avatar} size="xs" /> : <Avatar name="?" size="xs" /> : null}
                  </span>
                ) : null}
                <div className={cn("flex max-w-[78%] flex-col", mine ? "items-end" : "items-start")}>
                  <div
                    className={cn(
                      "rounded-3xl border text-base text-ink",
                      m.voice ? "px-2 py-1.5" : "whitespace-pre-wrap break-words px-4 py-2",
                      mine ? "border-orange-100 bg-orange-100" : "border-line bg-white",
                      mine && joinPrev && "rounded-tr-md",
                      mine && joinNext && "rounded-br-md",
                      !mine && joinPrev && "rounded-tl-md",
                      !mine && joinNext && "rounded-bl-md",
                    )}
                  >
                    {m.voice ? <VoiceMessage id={m.id} voice={m.voice} mine={mine} /> : m.text}
                  </div>
                  {!joinNext ? <span className="mt-0.5 px-1 text-xs text-ink-muted">{clock(m.at)}</span> : null}
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} />
      </div>

      {contactKind ? (
        <div role="alert" className="sticky bottom-[76px] mx-4 mb-2 flex gap-2 rounded-2xl bg-sun-100 p-3 text-sm text-ink-soft">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-sun-700" aria-hidden />
          <span>
            ดูเหมือนจะเป็น<b>{contactKind}</b> — ตกลงหรือโอนเงินนอกแอปจะไม่ได้รับการคุ้มครอง (เงินพักกลาง/ข้อพิพาท) ส่งได้ แต่ระวังนะ
          </span>
        </div>
      ) : null}
      <form onSubmit={submit} className="sticky bottom-0 flex items-center gap-2 border-t border-line bg-white px-3 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
        {recorder.state === "recording" ? (
          <>
            <IconButton type="button" aria-label="ยกเลิกข้อความเสียง" variant="secondary" icon={<Trash2 />} onClick={recorder.cancel} />
            <div role="status" className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full bg-red-100 px-4">
              <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-red-600" />
              <span className="font-bold tabular-nums text-red-700">{voiceLength(recorder.elapsed)}</span>
              <span className="truncate text-sm text-ink-soft">กำลังอัดเสียง… สูงสุด 1 นาที</span>
            </div>
            <IconButton type="button" aria-label="ส่งข้อความเสียง" variant="primary" icon={<SendHorizontal />} onClick={recorder.stop} />
          </>
        ) : (
          <>
            <IconButton
              type="button"
              aria-label="อัดข้อความเสียง"
              variant="secondary"
              icon={<Mic />}
              loading={recorder.state === "starting" || sendVoice.pending}
              onClick={() => void recorder.start()}
            />
            <label htmlFor="chat-input" className="sr-only">
              พิมพ์ข้อความ
            </label>
            <input
              ref={inputRef}
              id="chat-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="พิมพ์ข้อความ…"
              autoComplete="off"
              maxLength={500}
              className="h-12 min-w-0 flex-1 rounded-full border border-line-strong bg-white px-4 text-base outline-none focus-visible:border-ink focus-visible:ring-4 focus-visible:ring-orange-500/30"
            />
            <IconButton type="submit" aria-label="ส่ง" variant="primary" icon={<SendHorizontal />} disabled={!text.trim()} />
          </>
        )}
      </form>

      <Sheet open={callOpen} onOpenChange={setCallOpen}>
        <SheetContent>
          <div className="flex flex-col items-center gap-2 pb-4 pt-1 text-center">
            {other ? <Avatar name={other.name} tone={other.tone} src={other.avatar} verified={other.verified} size="lg" /> : null}
            <SheetTitle>{callable ? `โทรหา ${name}` : "ยังโทรในห้องนี้ไม่ได้"}</SheetTitle>
            <SheetDescription>{callable ? phone ?? "ไม่มีเบอร์ในระบบ" : callBlockedReason}</SheetDescription>
          </div>
          {callable ? (
            <div className="flex flex-col gap-3 pb-2">
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  setCallOpen(false);
                  toast("DEMO: ยังไม่โทรจริง — ระบบจริงจะโทรผ่านเบอร์กลาง ไม่เปิดเผยเบอร์ส่วนตัว", "info", 3800);
                }}
              >
                <Phone aria-hidden />
                โทรออก (DEMO)
              </Button>
              <p className="text-center text-xs text-ink-muted">โทรคุยเฉพาะเรื่องงานนี้ · ห้ามขอรหัสผ่านหรือนัดนอกจุดนัดรับ</p>
            </div>
          ) : (
            <Button
              size="lg"
              variant="secondary"
              className="mb-2 w-full"
              onClick={() => {
                setCallOpen(false);
                inputRef.current?.focus();
              }}
            >
              คุยในแชทแทน
            </Button>
          )}
        </SheetContent>
      </Sheet>

      <ChatOptionsSheet thread={thread} other={other} nickname={nickname} open={menuOpen} onOpenChange={setMenuOpen} onSafety={() => setSafetyOpen(true)} />

      <Sheet open={Boolean(confirm)} onOpenChange={(v) => !v && setConfirm(null)}>
        <SheetContent>
          {confirm ? (
            <div className="flex flex-col gap-4 pb-2">
              <div>
                <SheetTitle>ยอมรับข้อเสนอ {baht(confirm.price)}?</SheetTitle>
                <SheetDescription>มดคนนี้รับผิดชอบงานแล้ว ข้อเสนออื่นปิดอัตโนมัติ · ชำระ (DEMO) แล้วเงินพักกลางจนคุณกด “ได้รับของแล้ว”</SheetDescription>
              </div>
              <DemoBanner />
              <Button
                size="lg"
                loading={accept.pending}
                onClick={async () => {
                  const res = await accept.mutate(confirm.id);
                  setConfirm(null);
                  if (res.ok) router.push(`/checkout?task=${res.value.id}`);
                }}
              >
                ยืนยัน ไปชำระเงิน
              </Button>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
      {editOffer && req ? <OfferFormSheet request={req} previous={editOffer} open onOpenChange={(v) => !v && setEditOffer(null)} stayInChat /> : null}
      <Sheet open={safetyOpen} onOpenChange={setSafetyOpen}>
        <SheetContent>
          <SheetTitle>ความปลอดภัย</SheetTitle>
          <SheetDescription>ห้ามขอรหัสผ่าน ห้ามนัดนอกจุดนัดรับ ถ้าไม่สบายใจ แจ้งเราได้ทันที</SheetDescription>
          <div className="py-4">
            <SafetyActions
              taskId={thread.taskId}
              userId={other?.id}
              userName={other?.name}
              onBlock={async () => {
                if (!other) return;
                if ((await block.mutate(other.id)).ok) {
                  toast(`บล็อก${other.name}แล้ว`, "success");
                  router.replace("/chat");
                }
              }}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
