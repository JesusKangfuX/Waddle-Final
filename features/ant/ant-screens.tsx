"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, FlaskConical, Hourglass, LogOut, PackageCheck, Power, Store } from "lucide-react";
import { data, useMutation, useQuery, type WithdrawReason } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { canConfirmReceived, canWithdraw, contactRevealed, TASK_STATUS_META, WITHDRAW_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Goose } from "@/components/goose/goose";
import { MyGoose, MyGooseWalker, useMyGoose } from "@/components/goose/my-goose";
import { RequestBoard } from "@/features/request/request-board";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { SafetyActions } from "@/components/ui/safety-actions";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { StatusBadge, StatusTracker } from "@/components/ui/status-tracker";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MaskedContact, RatingStars } from "@/components/ui/task-bits";
import { TaskCard } from "@/components/ui/task-card";
import { TopBar } from "@/components/ui/top-bar";
import { HandoffPhoto, Receipt, shortRef } from "@/components/ui/task-blocks";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ExpiryChip } from "@/components/ui/expiry-chip";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";

/** N1 หางาน (โหมดมด): งานบริการที่รอคนรับ + บอร์ดคำขอให้เสนอราคา */
export function AntHomeScreen() {
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: jobs, loading } = useQuery("open-jobs", () => data.listOpenJobs());
  const { data: mine } = useQuery("my-jobs", () => data.listMyJobs());
  const { data: board } = useQuery("request-board", () => data.listRequestBoard());
  const online = session?.antOnline ?? false;
  const doing = mine?.filter((t) => ["awaiting_payment", "paid", "in_progress", "delivered"].includes(t.status)) ?? [];
  const g = useMyGoose("ant");

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center gap-3 px-4 pt-4">
        <Link href="/goose" aria-label={`ห่านนักหิ้วของฉัน: ${g.stage.name}`} className="shrink-0">
          <MyGoose track="ant" state={online ? "wave" : "empty"} size={72} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-ink-muted">รับงาน · {g.stage.name}</p>
          <h1 className="text-2xl font-bold leading-tight">หางาน</h1>
        </div>
      </header>
      <MyShopCard />
      <div className="mx-4 flex items-center gap-3 rounded-2xl border border-line bg-white py-2.5 pl-4 pr-3">
        <Power className={online ? "size-5 text-grass-700" : "size-5 text-ink-muted"} aria-hidden />
        <label htmlFor="ant-online" className="flex-1">
          <span className="block font-semibold">{online ? "ออนไลน์ รับงานอยู่" : "ออฟไลน์"}</span>
          <span className="text-xs text-ink-muted">{online ? "ผู้ฝากเห็นว่ามีมดพร้อม" : "เปิดเมื่อพร้อมรับงาน"}</span>
        </label>
        <Switch id="ant-online" checked={online} onCheckedChange={(v) => data.setAntOnline(v)} />
      </div>
      <div className="flex flex-col gap-4 px-4">
        {doing.length > 0 ? (
          <Link href={`/ant/jobs/${doing[0].id}`} className="flex items-center gap-3 rounded-2xl bg-orange-50 p-3">
            <Hourglass className="size-5 shrink-0 text-orange-700" aria-hidden />
            <span className="flex-1 text-sm">
              <span className="block font-semibold">กำลังทำ {doing.length} งาน</span>
              {doing[0].title} · {TASK_STATUS_META[doing[0].status].label}
            </span>
          </Link>
        ) : null}
        {!online ? (
          <EmptyState goose="empty" title="ออฟไลน์อยู่" description="เปิดสวิตช์ด้านบนเพื่อดูงานและคำขอใกล้คุณ" />
        ) : (
          <Tabs defaultValue="jobs">
            <TabsList>
              <TabsTrigger value="jobs">งานรอคนรับ {jobs?.length ? `(${jobs.length})` : ""}</TabsTrigger>
              <TabsTrigger value="requests">ขอยืมของ {board?.length ? `(${board.length})` : ""}</TabsTrigger>
            </TabsList>
            <TabsContent value="requests">
              <RequestBoard />
            </TabsContent>
            <TabsContent value="jobs">
              {loading && !jobs ? (
                <ListSkeleton rows={3} />
              ) : jobs && jobs.length > 0 ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm text-ink-muted">ใครว่างก็กดรับได้ คนแรกที่กดได้งานในราคาที่ผู้ฝากตั้ง · ผู้ฝากจ่าย (พักกลาง) หลังคุณรับ · งานที่มีคนรับหรือหมดเวลาจะหายจากบอร์ดทันที</p>
                  {jobs.map((t) => (
                    <TaskCard key={t.id} task={t} href={`/ant/jobs/${t.id}`} variant="ant" />
                  ))}
                </div>
              ) : (
                <Card className="overflow-hidden p-4">
                  <MyGooseWalker track="ant" label="ห่านนักหิ้วเดินรองานใหม่" />
                  <p className="mt-1 text-center font-semibold">ยังไม่มีงานใหม่</p>
                  <p className="text-center text-sm text-ink-muted">เดี๋ยวมีงานเข้ามา เราจะแจ้งเตือน</p>
                </Card>
              )}
            </TabsContent>
          </Tabs>
        )}
        <DemoBanner />
      </div>
    </div>
  );
}

/** การ์ดร้านของฉัน (ผู้ให้บริการขายของได้ด้วย) */
function MyShopCard() {
  const { data: shop } = useQuery("my-shop", () => data.getMyShop());
  const { data: orders } = useQuery("shop-orders", () => data.listShopOrders());
  const waiting = orders?.filter((o) => ["awaiting_payment", "paid", "in_progress"].includes(o.status)).length ?? 0;
  if (shop === undefined) return null;
  return (
    <Link href={shop ? "/shop/manage" : "/shop/new"} className="press mx-4 flex items-center gap-3 rounded-2xl bg-grass-100 p-3 outline-none">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-grass-700">
        <Store className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{shop ? shop.name : "เปิดร้านของคุณ"}</span>
        <span className="block text-xs text-ink-soft">{shop ? (waiting ? `${waiting} ออเดอร์รอส่ง` : "ไม่มีออเดอร์ค้าง") : "ขายคุกกี้ ขนม ของทำเอง ให้คนในมอ"}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/** N2 งานที่รับ */
export function AntJobsScreen() {
  const { data: jobs, loading } = useQuery("my-jobs", () => data.listMyJobs());
  const active = jobs?.filter((t) => ["awaiting_payment", "paid", "in_progress", "delivered", "disputed"].includes(t.status)) ?? [];
  const done = jobs?.filter((t) => ["released", "cancelled"].includes(t.status)) ?? [];
  const list = (items: typeof active, empty: string) =>
    loading && !jobs ? (
      <ListSkeleton rows={2} />
    ) : items.length ? (
      <div className="flex flex-col gap-3">
        {items.map((t) => (
          <TaskCard key={t.id} task={t} href={`/ant/jobs/${t.id}`} />
        ))}
      </div>
    ) : (
      <EmptyState
        goose="empty"
        title={empty}
        description="รับงานได้ที่หน้างานรอบตัว"
        action={
          <Button asChild>
            <Link href="/ant">ดูงานรอบตัว</Link>
          </Button>
        }
      />
    );
  return (
    <>
      <TopBar title="งานที่รับ" hideBack />
      <div className="px-4">
        <Tabs defaultValue="active">
          <TabsList>
            <TabsTrigger value="active">กำลังทำ</TabsTrigger>
            <TabsTrigger value="done">เสร็จแล้ว</TabsTrigger>
          </TabsList>
          <TabsContent value="active">{list(active, "ยังไม่มีงานที่กำลังทำ")}</TabsContent>
          <TabsContent value="done">{list(done, "ยังไม่มีงานที่เสร็จ")}</TabsContent>
        </Tabs>
      </div>
    </>
  );
}

/** N3 รายละเอียดงาน (ฝั่งมด): รับงาน (ยืนยันรับผิดชอบ) → รอผู้ฝากจ่าย → เริ่มทำ → แจ้งส่งของ → ผู้ฝากกดได้รับ → เงินเข้า */
export function AntJobScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const { data: session } = useQuery("session", () => data.getSession());
  const requesterId = task?.requesterId;
  const { data: requester } = useQuery(requesterId ? `user:${requesterId}` : null, () => data.getUser(requesterId ?? ""));
  const [photo, setPhoto] = useState("");
  const [confirm, setConfirm] = useState<null | "accept" | "withdraw" | "deliver">(null);
  const [reason, setReason] = useState<WithdrawReason>("emergency");
  const [note, setNote] = useState("");
  const accept = useMutation(data.acceptJob);
  const start = useMutation(data.startJob);
  const deliver = useMutation(data.deliverJob);
  const withdraw = useMutation(data.withdrawJob);
  const simulate = useMutation(data.simulateNext);
  const block = useMutation(data.blockUser);

  if (loading && !task) return <PageSkeleton />;
  if (!task) return <EmptyState goose="error" title="ไม่พบงานนี้" />;
  const mine = task.antId === session?.userId;
  const revealed = mine && contactRevealed(task.status);
  const open = task.status === "open" && !task.antId;
  const gone = !open && !mine;

  if (gone)
    return (
      <>
        <TopBar title={task.title} backHref="/ant" />
        <EmptyState
          goose="empty"
          title={task.status === "expired" ? "งานนี้หมดเวลาแล้ว" : "งานนี้มีคนรับไปแล้ว"}
          description="งานที่มีคนรับหรือหมดเวลาจะหายจากบอร์ดทันที ลองดูงานอื่นได้เลย"
          action={
            <Button asChild>
              <Link href="/ant">ดูงานอื่น</Link>
            </Button>
          }
        />
      </>
    );

  return (
    <>
      <TopBar title={task.title} subtitle={`${taskKindLabel(task)} · ${shortRef(task.id)}`} backHref={mine ? "/ant/jobs" : "/ant"} />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <DemoBanner />
        <Card tone="orange" className="flex items-center justify-between gap-3 p-4">
          <span>
            <span className="block text-sm text-ink-soft">ค่าหิ้วที่ได้</span>
            <span className="text-3xl font-bold">{baht(task.fee)}</span>
            {open && task.expiresAt ? <ExpiryChip expiresAt={task.expiresAt} className="mt-1" /> : null}
          </span>
          <StatusBadge status={task.status} />
        </Card>

        {mine && task.status === "awaiting_payment" ? (
          <Notice tone="warn" title="รอผู้ฝากชำระเงินก่อน">
            ยังไม่ต้องออกไปซื้อของหรือรับของ เมื่อผู้ฝากจ่ายแล้ว (เงินพักกลาง) ปุ่ม “เริ่มงาน” จะกดได้
          </Notice>
        ) : null}
        {mine && task.status === "paid" ? (
          <Notice tone="info" title="ผู้ฝากจ่ายแล้ว เริ่มงานได้เลย">
            เงินพักกลางไว้ คุณจะได้รับเมื่อผู้ฝากกด “ได้รับของแล้ว”
          </Notice>
        ) : null}
        {mine && task.status === "in_progress" ? (
          <Card className="flex flex-col gap-3 p-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <PackageCheck className="size-5" aria-hidden /> ส่งของ
            </h2>
            <p className="text-sm text-ink-soft">ส่งที่จุดนัดรับแล้วกดแจ้ง ไม่ต้องใช้รหัส · ผู้ฝากกด “ได้รับของแล้ว” เงินเข้ากระเป๋าคุณทันที</p>
            <PhotoInput id="handoff-photo" label="รูปตอนส่งของ" optional value={photo} onChange={setPhoto} />
          </Card>
        ) : null}
        {mine && task.status === "delivered" ? (
          <Card className="flex flex-col gap-3 p-4">
            {task.handoffPhoto ? <HandoffPhoto caption="รูปที่คุณส่ง" /> : null}
            <p className="text-sm text-ink-soft">แจ้งส่งของแล้ว · รอผู้ฝากกด “ได้รับของแล้ว” แล้วเงินจะโอนเข้ากระเป๋า DEMO ทันที</p>
          </Card>
        ) : null}
        {mine && task.status === "released" ? (
          <Card tone="grass" className="flex items-center gap-3 p-4">
            <Goose state="success" size={64} decorative />
            <p className="flex-1 text-sm text-ink-soft">
              <span className="block font-bold text-ink">ได้รับเงินแล้ว {baht(task.total)}</span>
              ผู้ฝากยืนยันรับของแล้ว ดูยอดได้ที่กระเป๋า
            </p>
          </Card>
        ) : null}

        {requester ? (
          <Card className="flex items-center gap-3 p-4">
            <Avatar name={requester.name} tone={requester.tone} src={requester.avatar} verified={requester.verified} />
            <div className="min-w-0 flex-1">
              <p className="font-bold">
                {requester.name} <span className="font-normal text-ink-muted">· ผู้ฝาก</span>
              </p>
              <RatingStars value={requester.rating} />
              <MaskedContact revealed={revealed} phone={task.contactPhone} className="mt-1" />
            </div>
          </Card>
        ) : null}

        <Receipt task={task} viewer="ant" revealed={revealed} />

        {mine ? (
          <Card className="p-4">
            <h2 className="mb-3 text-lg font-bold">สถานะงาน</h2>
            <StatusTracker status={task.status} timeline={task.timeline} />
          </Card>
        ) : null}

        {open ? (
          <Notice tone="info">
            กดรับงาน = รับผิดชอบงานนี้ ผู้ฝากจะจ่ายเงิน (พักกลาง) หลังคุณรับ · เบอร์และเลขห้องแสดงหลังผู้ฝากจ่าย · ถ้ามีเหตุฉุกเฉินถอนตัวได้ งานจะกลับขึ้นบอร์ดให้คนอื่น
          </Notice>
        ) : null}

        {mine && canWithdraw(task.status) ? (
          <Button variant="ghost" className="text-red-700" onClick={() => setConfirm("withdraw")}>
            <LogOut aria-hidden /> ถอนตัว / มีเหตุฉุกเฉิน
          </Button>
        ) : null}

        <section aria-labelledby="ant-safety" className="flex flex-col gap-2">
          <h2 id="ant-safety" className="text-sm font-bold text-ink-muted">
            ความปลอดภัย
          </h2>
          <SafetyActions
            taskId={task.id}
            userId={task.requesterId}
            userName={requester?.name}
            onBlock={async () => {
              if ((await block.mutate(task.requesterId)).ok) {
                toast("บล็อกแล้ว", "success");
                router.replace("/ant");
              }
            }}
          />
        </section>

        {mine && (task.status === "awaiting_payment" || canConfirmReceived(task.status)) ? (
          <div className="flex flex-col gap-2 rounded-xl border border-dashed border-line-strong p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <FlaskConical className="size-4" aria-hidden /> เครื่องมือเดโม (บัญชีเดียว)
            </p>
            <Button variant="sky" size="sm" loading={simulate.pending} onClick={() => simulate.mutate(task.id)}>
              {task.status === "awaiting_payment" ? "จำลอง: ผู้ฝากชำระเงิน" : "จำลอง: ผู้ฝากกดได้รับของแล้ว"}
            </Button>
          </div>
        ) : null}
      </div>

      {open ? (
        <StickyAction>
          <Button size="lg" className="w-full" onClick={() => setConfirm("accept")}>
            รับงานนี้ · {baht(task.fee)}
          </Button>
        </StickyAction>
      ) : mine && (task.status === "awaiting_payment" || task.status === "paid") ? (
        <StickyAction className="flex gap-3">
          {task.threadId ? (
            <Button asChild variant="secondary" size="lg">
              <Link href={`/chat/${task.threadId}`}>แชท</Link>
            </Button>
          ) : null}
          <Button
            size="lg"
            className="flex-1"
            disabled={task.status !== "paid"}
            loading={start.pending}
            onClick={async () => {
              if ((await start.mutate(task.id)).ok) toast("เริ่มงานแล้ว", "success");
            }}
          >
            {task.status === "paid" ? "เริ่มงาน" : "รอผู้ฝากจ่ายเงิน…"}
          </Button>
        </StickyAction>
      ) : mine && task.status === "in_progress" ? (
        <StickyAction>
          <Button size="lg" variant="grass" className="w-full" onClick={() => setConfirm("deliver")}>
            แจ้งว่าส่งของแล้ว
          </Button>
        </StickyAction>
      ) : null}

      <ConfirmDialog
        open={confirm === "accept"}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title="รับงานนี้และรับผิดชอบจนจบ?"
        description="งานจะหายจากบอร์ดและเข้ามาอยู่ในงานของคุณ ผู้ฝากจะชำระเงิน (พักกลาง) แล้วคุณจึงเริ่มงาน"
        confirmLabel="รับงาน"
        cancelLabel="ยังไม่รับ"
        onConfirm={async () => {
          if (!(await accept.mutate(task.id)).ok) return;
          toast("รับงานแล้ว รอผู้ฝากชำระเงิน", "success");
        }}
      />
      <ConfirmDialog
        open={confirm === "deliver"}
        onOpenChange={(v) => !v && setConfirm(null)}
        tone="primary"
        title="ส่งของถึงมือผู้ฝากแล้ว?"
        description="ผู้ฝากจะได้รับแจ้งให้กด “ได้รับของแล้ว” แล้วเงินจะโอนเข้ากระเป๋าคุณทันที"
        confirmLabel="แจ้งส่งของ"
        cancelLabel="ยังไม่ส่ง"
        onConfirm={async () => {
          if (!(await deliver.mutate(task.id, photo || undefined)).ok) return;
          toast("แจ้งส่งของแล้ว รอผู้ฝากยืนยัน", "success");
        }}
      />
      <ConfirmDialog
        open={confirm === "withdraw"}
        onOpenChange={(v) => !v && setConfirm(null)}
        title="ถอนตัวจากงานนี้?"
        description={`งานจะกลับขึ้นบอร์ดให้มดคนอื่นรับต่อทันที${["paid", "in_progress"].includes(task.status) ? " · เงินที่ผู้ฝากจ่ายจะคืนให้ผู้ฝาก (DEMO)" : ""} · ย้อนกลับไม่ได้`}
        confirmLabel="ถอนตัว"
        cancelLabel="ทำต่อ"
        onConfirm={async () => {
          if (reason === "other" && note.trim().length < 3) {
            toast("บอกเหตุผลสั้น ๆ ก่อนถอนตัว", "error");
            return false;
          }
          if (!(await withdraw.mutate(task.id, reason, note.trim() || undefined)).ok) return false;
          toast("ถอนตัวแล้ว งานกลับขึ้นบอร์ด", "info");
          router.replace(reason === "emergency" || reason === "unsafe" ? `/sos?task=${task.id}` : "/ant");
        }}
      >
        <RadioGroup value={reason} onValueChange={(v) => setReason(v as WithdrawReason)} aria-label="เหตุผล">
          {WITHDRAW_REASONS.map((r) => (
            <RadioRow key={r.key} id={`wd-${r.key}`} value={r.key} title={r.label} description={r.hint} />
          ))}
        </RadioGroup>
        <Field label="รายละเอียด" htmlFor="wd-note" optional={reason !== "other"} className="mt-3">
          <Textarea id="wd-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} className="min-h-20" />
        </Field>
      </ConfirmDialog>
    </>
  );
}

/** N4 กระเป๋า DEMO */
export function WalletScreen() {
  const { data: entries, loading } = useQuery("wallet", () => data.listWallet());
  const released = entries?.filter((e) => e.kind === "release").reduce((s, e) => s + e.amount, 0) ?? 0;
  const held = entries?.filter((e) => e.kind === "hold").reduce((s, e) => s + e.amount, 0) ?? 0;

  return (
    <>
      <TopBar title="กระเป๋า" hideBack subtitle="ค่าหิ้วที่ได้จากงาน (DEMO)" />
      <div className="flex flex-col gap-4 px-4">
        <DemoBanner />
        <Card tone="sun" className="flex items-center gap-3 p-4">
          <div className="flex-1">
            <p className="text-sm text-ink-soft">ได้รับแล้ว</p>
            <p className="font-display text-4xl font-bold">{baht(released)}</p>
            <p className="mt-1 text-sm text-ink-soft">เงินพักกลาง (รอผู้ฝากกดได้รับของ) {baht(held)}</p>
          </div>
          <Goose state="payment" size={104} decorative />
        </Card>
        <Notice tone="info">ไม่มีการถอนเงินจริง · เงินเข้ากระเป๋าทันทีที่ผู้ฝากกด “ได้รับของแล้ว” (DEMO)</Notice>
        <section aria-labelledby="wallet-list" className="flex flex-col gap-2">
          <h2 id="wallet-list" className="text-lg font-bold">
            รายการ
          </h2>
          {loading && !entries ? (
            <ListSkeleton rows={3} />
          ) : entries && entries.length > 0 ? (
            <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
              {entries.map((e) => (
                <li key={e.id} className="flex items-center gap-3 p-3">
                  <span
                    className={
                      e.kind === "release"
                        ? "grid size-10 place-items-center rounded-full bg-grass-100"
                        : e.kind === "hold"
                          ? "grid size-10 place-items-center rounded-full bg-sun-100"
                          : "grid size-10 place-items-center rounded-full bg-cream-deep"
                    }
                  >
                    {e.kind === "refund" ? <ArrowUpRight className="size-5" aria-hidden /> : e.kind === "hold" ? <Hourglass className="size-5" aria-hidden /> : <ArrowDownLeft className="size-5" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{e.label}</span>
                    <span className="text-xs text-ink-muted">
                      {e.kind === "release" ? "โอนเข้ากระเป๋าแล้ว" : e.kind === "hold" ? "พักกลาง" : "คืนผู้ฝาก"} · {timeAgo(e.at)}
                    </span>
                  </span>
                  <span className={e.kind === "release" ? "font-bold text-grass-700" : e.kind === "refund" ? "font-bold text-ink-muted line-through" : "font-bold text-sun-700"}>
                    +{baht(e.amount)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState goose={null} title="ยังไม่มีรายการ" />
          )}
        </section>
      </div>
    </>
  );
}
