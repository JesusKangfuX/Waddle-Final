"use client";

import { usePageTitle } from "@/lib/use-page-title";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useState } from "react";
import { ArrowDownUp, CalendarDays, ChevronRight, Clock, Flag, HeartHandshake, ExternalLink, MapPin, MessagesSquare, Pencil, Plus, Search, Share2, SlidersHorizontal, Users, X } from "lucide-react";
import { ArtGlyph } from "@/components/ui/task-art";
import { data, useMutation, useQuery, type Activity, type ActivityCategory, type ActivityLevel } from "@/lib/data";
import { clock, dateTime, shortDate } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PosterPicker } from "@/components/ui/poster-picker";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RuleAck } from "@/components/ui/rule-ack";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Thumb } from "@/components/ui/thumb-art";
import { matchesQuery } from "@/lib/search";
import { useCapabilities } from "@/components/ui/access";
import { TopBar } from "@/components/ui/top-bar";
import { ACTIVITY_CATEGORIES, activityCategory } from "@/features/activities/activity-meta";
import { cn } from "@/lib/utils";

function Capacity({ a }: { a: Activity }) {
  const n = a.participantIds.length;
  const full = n >= a.capacity;
  return (
    <div className="flex items-center gap-2">
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-cream-deep" aria-hidden>
        <span className={cn("block h-full rounded-full", full ? "bg-red-600" : "bg-grass-500")} style={{ width: `${Math.min(100, (n / a.capacity) * 100)}%` }} />
      </span>
      <span className={cn("text-sm font-semibold", full ? "text-red-700" : "text-ink")}>{full ? "เต็มแล้ว" : `${n}/${a.capacity} คน`}</span>
    </div>
  );
}

const LEVELS: { key: ActivityLevel; label: string }[] = [
  { key: "all", label: "ทุกระดับ" },
  { key: "beginner", label: "มือใหม่" },
  { key: "mid", label: "ปานกลาง" },
  { key: "pro", label: "เก่ง/จริงจัง" },
];
const levelLabel = (k?: ActivityLevel) => LEVELS.find((l) => l.key === k)?.label;

/** รายการข้อมูลเพิ่มเติมของกิจกรรม ตามประเภท */
function extraRows(a: Activity): { label: string; value: string }[] {
  const rows: { label: string; value: string | undefined }[] = [
    { label: "ปิดรับสมัคร", value: a.deadline ? dateTime(a.deadline) : undefined },
    { label: "ระยะเวลา", value: a.days ? `${a.days} วัน` : undefined },
    { label: "ขนาดทีม", value: a.teamSize ? `ทีมละ ${a.teamSize} คน` : undefined },
    { label: "รางวัล", value: a.prize },
    { label: "วิชา", value: a.subject },
    { label: "ระดับ", value: levelLabel(a.level) },
    { label: "ของที่ต้องเตรียม", value: a.bring },
  ];
  return rows.filter((r): r is { label: string; value: string } => Boolean(r.value));
}

/** เวลาเริ่มแบบนับถอยหลัง (ภายใน 24 ชม.) */
function startsIn(iso: string): string | null {
  const m = Math.round((new Date(iso).getTime() - Date.now()) / 60000);
  if (m < 0) return "เริ่มแล้ว";
  if (m < 60) return `เริ่มใน ${Math.max(m, 1)} นาที`;
  if (m < 24 * 60) return `เริ่มใน ${Math.floor(m / 60)} ชม.`;
  return null;
}

/** จบแล้วหรือยัง: ค่ายนับเป็นวัน อย่างอื่นนับ 2 ชม. จากเวลาเริ่ม */
function hasEnded(a: Activity): boolean {
  const span = a.days ? a.days * 24 * 3600_000 : 2 * 3600_000;
  return new Date(a.startAt).getTime() + span < Date.now();
}

const byStart = (x: Activity, y: Activity) => new Date(x.startAt).getTime() - new Date(y.startAt).getTime();

/** ดาวน์โหลดไฟล์ .ics ของกิจกรรมนี้ (สร้างในเครื่อง) */
function addToCalendar(a: Activity) {
  const f = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const start = new Date(a.startAt);
  // B-100: ค่ายหลายวันลงปฏิทินครบทุกวัน (เดิม = เริ่ม + 2 ชม. เสมอ)
  const end = new Date(start.getTime() + (a.days && a.days > 1 ? (a.days - 1) * 24 * 3600_000 + 10 * 3600_000 : 2 * 3600_000));
  const esc = (t: string) => t.replace(/[,;\\]/g, (c) => `\\${c}`).replace(/\n/g, " ");
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Waddle//TH",
    "BEGIN:VEVENT",
    `UID:${a.id}@waddle`,
    `DTSTAMP:${f(new Date())}`,
    `DTSTART:${f(start)}`,
    `DTEND:${f(end)}`,
    `SUMMARY:${esc(a.title)}`,
    `LOCATION:${esc(a.place)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  const el = document.createElement("a");
  el.href = url;
  el.download = `${a.id}.ics`;
  el.click();
  // มือถือบางเครื่องดาวน์โหลดไม่ทันถ้าคืน URL ทันที (B-100)
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  toast("บันทึกไฟล์ปฏิทินแล้ว", "success");
}

/** กลุ่มรูปคนที่เข้าร่วม (ซ้อนกัน) */
function AvatarStack({ ids, users }: { ids: string[]; users?: { id: string; name: string; tone: import("@/lib/data").Tone; avatar?: string }[] }) {
  const shown = ids.slice(0, 3);
  return (
    <span className="flex -space-x-1.5" aria-hidden>
      {shown.map((id) => {
        const u = users?.find((x) => x.id === id);
        return (
          <span key={id} className="size-5 shrink-0 overflow-hidden rounded-full ring-2 ring-white [&>*]:size-5 [&_img]:size-5 [&_svg]:size-5 [&>*]:text-[9px]">
            <Avatar name={u?.name ?? "?"} tone={u?.tone ?? "sky"} src={u?.avatar} size="xs" />
          </span>
        );
      })}
      {ids.length > shown.length ? (
        <span className="grid size-5 place-items-center rounded-full bg-cream-deep text-[9px] font-bold text-ink-soft ring-2 ring-white">+{ids.length - shown.length}</span>
      ) : null}
    </span>
  );
}

function ActivityCard({
  a,
  me,
  users,
  onJoin,
  joining,
}: {
  a: Activity;
  me?: { id: string };
  users?: { id: string; name: string; tone: import("@/lib/data").Tone; avatar?: string }[];
  onJoin: (a: Activity) => Promise<void>;
  joining: boolean;
}) {
  const cat = activityCategory(a.category);
  const n = a.participantIds.length;
  const left = a.capacity - n;
  const full = left <= 0;
  const joined = Boolean(me && a.participantIds.includes(me.id));
  const isHost = me?.id === a.hostId;
  const soon = startsIn(a.startAt);
  const [dow, day, month] = shortDate(a.startAt).split(" ");
  return (
    <Card className="relative flex flex-col gap-2 p-3">
      <div className="flex items-start gap-2.5">
        <div className="flex w-12 shrink-0 flex-col items-center rounded-xl bg-orange-50 py-1.5 text-orange-800">
          <span className="text-[11px] font-semibold leading-none">{dow}</span>
          <span className="font-display text-xl font-bold leading-tight">{day}</span>
          <span className="text-[11px] font-semibold leading-none">{month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-800">
              <ArtGlyph emoji={cat.emoji} className="text-[12px]" /> {cat.label}
            </span>
            {soon ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">{soon}</span> : null}
            {joined ? <span className="rounded-full bg-grass-100 px-2 py-0.5 text-xs font-semibold text-grass-700">{isHost ? "ฉันเป็นผู้ชวน" : "เข้าร่วมแล้ว"}</span> : null}
          </div>
          <Link
            href={`/activities/${a.id}`}
            className="mt-0.5 block text-[15px] font-bold leading-snug text-ink outline-none after:absolute after:inset-0 after:rounded-[inherit] after:content-[''] focus-visible:after:ring-4 focus-visible:after:ring-orange-500/30"
          >
            <span translate="no">{a.title}</span>
          </Link>
          <p className="flex items-center gap-1 text-xs text-ink-muted">
            <Clock className="size-3.5 shrink-0" aria-hidden /> {clock(a.startAt)}
            <span aria-hidden>·</span>
            <MapPin className="size-3.5 shrink-0" aria-hidden />{" "}
            <span className="truncate" translate="no">
              {a.place}
            </span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <AvatarStack ids={a.participantIds} users={users} />
        <span className="min-w-0 flex-1">
          <span className="block h-1.5 overflow-hidden rounded-full bg-cream-deep" aria-hidden>
            <span className={cn("block h-full rounded-full", full ? "bg-red-600" : left <= 2 ? "bg-orange-500" : "bg-grass-500")} style={{ width: `${Math.min(100, (n / a.capacity) * 100)}%` }} />
          </span>
          <span className={cn("mt-1 block text-xs font-semibold", full ? "text-red-700" : left <= 2 ? "text-orange-700" : "text-ink-muted")}>
            {full ? "เต็มแล้ว" : left <= 2 ? `เหลืออีก ${left} ที่` : `${n}/${a.capacity} คน`}
          </span>
        </span>
        {joined || isHost ? (
          <span className="relative z-10 rounded-full bg-grass-100 px-3.5 py-1 text-xs font-semibold text-grass-700">{isHost ? "ผู้ชวน" : "เข้าร่วมแล้ว"}</span>
        ) : (
          <ConfirmButton
            size="sm"

            tone="primary"
            className="relative z-10 shrink-0"
            disabled={full}
            loading={joining}
            title="เข้าร่วมกิจกรรมนี้?"
            description={`“${a.title}” · ${dateTime(a.startAt)} · ${a.place} · เข้าร่วมแล้วระบบจะสร้างแชทกลุ่มให้`}
            confirmLabel="ยืนยันเข้าร่วม"
            cancelLabel="ยังไม่เข้าร่วม"
            onConfirm={() => onJoin(a)}
          >
            {full ? "เต็มแล้ว" : "เข้าร่วม"}
          </ConfirmButton>
        )}
      </div>
    </Card>
  );
}

/** A1 บอร์ดหาเพื่อนทำกิจกรรม (ไม่เกี่ยวกับเงิน) */
export function ActivitiesScreen() {
  const { caps: accCaps, known: accKnown, guest: accGuest } = useCapabilities();
  const outsider = accKnown && !accGuest && !accCaps.isKmutt; // B-35: สร้างกิจกรรมได้เฉพาะคน มจธ. (D-123)
  const [cat, setCat] = useState<ActivityCategory | "all">("all");
  const [mineOnly, setMineOnly] = useState(false);
  const [catOpen, setCatOpen] = useState(false);
  const [sort, setSort] = useState<"soon" | "seats">("soon");
  const { data: activities, loading } = useQuery("activities:all", () => data.listActivities("all"));
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: users } = useQuery("users", () => data.listUsers());
  const join = useMutation(data.joinActivity);
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query).trim().toLowerCase();

  const isFull = (x: Activity) => x.participantIds.length >= x.capacity;
  const isMine = (x: Activity) => Boolean(me && (x.hostId === me.id || x.participantIds.includes(me.id)));
  const upcoming = (activities ?? []).filter((x) => !hasEnded(x));
  // เต็มแล้วซ่อนจากรายการหลัก (ยกเว้นกิจกรรมของฉัน)
  const visible = upcoming.filter((x) => isMine(x) || !isFull(x));
  const matches = visible.filter((x) => cat === "all" || x.category === cat).filter((x) => !q || matchesQuery([x.title, x.description, x.place, activityCategory(x.category).label], q));
  const mineList = matches.filter(isMine).sort(byStart);
  const others = mineOnly ? [] : matches.filter((x) => !isMine(x)).sort((x, y) => (sort === "seats" ? y.capacity - y.participantIds.length - (x.capacity - x.participantIds.length) : byStart(x, y)));
  const shownCount = mineList.length + others.length;
  const filterCount = mineOnly ? 1 : 0;
  const myNext = upcoming.filter(isMine).sort(byStart)[0];
  const counts = (k: ActivityCategory) => visible.filter((x) => x.category === k).length;

  const doJoin = async (a: Activity) => {
    if ((await join.mutate(a.id)).ok) toast("เข้าร่วมแล้ว · สร้างแชทกลุ่มให้แล้ว เจอกันนะ", "success");
  };

  return (
    <FlowPage
      title="หาเพื่อนทำกิจกรรม"
      subtitle={<ExampleTag label="กิจกรรมตัวอย่าง" className="mt-0.5" />}
      action={
        outsider ? undefined : (
          <StickyAction>
            <Button asChild size="lg" className="w-full">
              <Link href="/activities/new">
                <Plus aria-hidden /> สร้างกิจกรรม
              </Link>
            </Button>
          </StickyAction>
        )
      }
    >
      {myNext ? (
        <Link
          href={`/activities/${myNext.id}`}
          className="press flex items-center gap-3 rounded-[22px] bg-gradient-to-br from-orange-500 to-orange-400 p-3.5 text-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[rgb(255_255_255/0.25)]">
            <ArtGlyph emoji={activityCategory(myNext.category).emoji} className="text-[26px]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-[rgb(255_255_255/0.85)]">กิจกรรมถัดไปของฉัน{startsIn(myNext.startAt) ? ` · ${startsIn(myNext.startAt)}` : ""}</span>
            <span className="block truncate text-base font-bold">{myNext.title}</span>
            <span className="block truncate text-xs text-[rgb(255_255_255/0.85)]">
              {dateTime(myNext.startAt)} · {myNext.place}
            </span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ) : (
        <p className="flex items-center gap-2 rounded-2xl bg-orange-50 px-3.5 py-2.5 text-sm text-ink-soft">
          <HeartHandshake className="size-4 shrink-0 text-orange-700" aria-hidden />
          ชวนกันไปค่าย แข่ง เล่นกีฬา อ่านหนังสือ · บอร์ดนี้ไม่มีการเก็บเงิน
        </p>
      )}

      <div className="flex items-center gap-2">
        <label className="relative block min-w-0 flex-1">
          <span className="sr-only">ค้นหากิจกรรม</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            id="activity-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="หากิจกรรม ค่าย แข่งขัน สถานที่…"
            className="h-11 rounded-full border-ink/5 pl-11 text-sm shadow-soft"
          />
        </label>
        <button
          type="button"
          onClick={() => setCatOpen(true)}
          aria-label={filterCount ? `คัดกรอง (${filterCount})` : "คัดกรอง"}
          className={cn(
            "press relative grid size-11 shrink-0 place-items-center rounded-full shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
            filterCount ? "bg-orange-500 text-white" : "bg-white text-ink",
          )}
        >
          <SlidersHorizontal className="size-5" aria-hidden />
          {filterCount ? <span className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-red-600 text-[11px] font-bold text-white">{filterCount}</span> : null}
        </button>
      </div>

      <div role="radiogroup" aria-label="หมวดกิจกรรม" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <Chip role="radio" selected={cat === "all"} onClick={() => setCat("all")} className="h-8 shrink-0 px-3 text-[13px]">
          ทั้งหมด {visible.length}
        </Chip>
        {ACTIVITY_CATEGORIES.map((c) => (
          <Chip key={c.key} role="radio" selected={cat === c.key} onClick={() => setCat(c.key)} icon={<ArtGlyph emoji={c.emoji} />} className="h-8 shrink-0 px-3 text-[13px]">
            {c.label} {counts(c.key)}
          </Chip>
        ))}
      </div>

      <div className="flex items-center gap-2">
        {filterCount ? (
          <div role="group" aria-label="ตัวกรองที่ใช้อยู่" className="no-scrollbar -mx-1 flex min-w-0 flex-1 gap-1.5 overflow-x-auto px-1">
            {mineOnly ? (
              <Chip selected className="h-8 shrink-0 px-3 text-sm" icon={<X />} onClick={() => setMineOnly(false)}>
                ของฉัน
              </Chip>
            ) : null}
          </div>
        ) : (
          <span className="flex-1 text-xs text-ink-muted">{shownCount} กิจกรรม</span>
        )}
        <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted">
          <ArrowDownUp className="size-3.5" aria-hidden />
          <button type="button" onClick={() => setSort((v) => (v === "soon" ? "seats" : "soon"))} className="font-semibold text-ink-soft underline-offset-2 hover:underline">
            {sort === "soon" ? "เรียงตามเวลา" : "เรียงตามที่ว่าง"}
          </button>
        </span>
      </div>

      <Sheet open={catOpen} onOpenChange={setCatOpen}>
        <SheetContent>
          <div className="flex flex-col gap-4 px-1 pb-2">
            <div>
              <SheetTitle>คัดกรองกิจกรรม</SheetTitle>
              <SheetDescription>เลือกกิจกรรมที่อยากเห็น</SheetDescription>
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-ink">อื่นๆ</p>
              <div className="flex flex-wrap gap-2">
                <Chip selected={mineOnly} onClick={() => setMineOnly((v) => !v)}>
                  เฉพาะกิจกรรมของฉัน
                </Chip>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" className="flex-1" disabled={!filterCount} onClick={() => setMineOnly(false)}>
                ล้างตัวกรอง
              </Button>
              <Button type="button" className="flex-1" onClick={() => setCatOpen(false)}>
                ดู {shownCount} กิจกรรม
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
      {loading && !activities ? (
        <ListSkeleton rows={3} />
      ) : shownCount > 0 ? (
        <div className="flex flex-col gap-3">
          {mineList.length > 0 ? (
            <section aria-labelledby="my-activities" className="flex flex-col gap-2">
              <h2 id="my-activities" className="text-sm font-bold text-ink-soft">
                กิจกรรมของฉัน
              </h2>
              {mineList.map((a) => (
                <ActivityCard key={a.id} a={a} me={me ?? undefined} users={users} onJoin={doJoin} joining={join.pending} />
              ))}
            </section>
          ) : null}
          {others.length > 0 ? (
            <section aria-label="กิจกรรมทั้งหมด" className="flex flex-col gap-2">
              {mineList.length > 0 ? <h2 className="text-sm font-bold text-ink-soft">กิจกรรมทั้งหมด</h2> : null}
              {others.map((a) => (
                <ActivityCard key={a.id} a={a} me={me ?? undefined} users={users} onJoin={doJoin} joining={join.pending} />
              ))}
            </section>
          ) : null}
        </div>
      ) : (
        <EmptyState
          goose="empty"
          title={q || filterCount > 0 || cat !== "all" ? "ไม่พบกิจกรรมที่ตรงกัน" : "ยังไม่มีกิจกรรม"}
          description={q || filterCount > 0 ? "ลองเปลี่ยนคำค้น หรือล้างตัวกรอง" : "เป็นคนแรกที่ชวนเพื่อนทำกิจกรรม"}
        />
      )}
    </FlowPage>
  );
}

/** A2 รายละเอียด + เข้าร่วม */
export function ActivityScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: a, loading } = useQuery(`activity:${id}`, () => data.getActivity(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: me } = useQuery("me", () => data.getMe());
  const join = useMutation(data.joinActivity);
  const leave = useMutation(data.leaveActivity);
  const cancelAct = useMutation(data.cancelActivity);
  const [openedAt] = useState(() => Date.now());
  // ห้องแชทกลุ่มของกิจกรรม — มีเฉพาะผู้ชวนและคนที่เข้าร่วมแล้ว (key ตามรายชื่อสมาชิก จะดึงใหม่เมื่อเข้า/ออก)
  const { data: chatId } = useQuery(me && a ? `activity-chat:${id}:${me.id}:${a.participantIds.join(",")}` : null, () => data.getActivityChat(id));

  usePageTitle(a?.title);
  if (loading && !a) return <PageSkeleton />;
  if (!a)
    return (
      <>
        <TopBar title="กิจกรรม" backHref="/activities" />
        <EmptyState goose="error" title="ไม่พบกิจกรรมนี้" />
      </>
    );
  const cat = activityCategory(a.category);
  const host = users?.find((u) => u.id === a.hostId);
  const joined = Boolean(me && a.participantIds.includes(me.id));
  const isHost = me?.id === a.hostId;
  const ended = new Date(a.startAt).getTime() <= openedAt; // เริ่มแล้วแก้ไขไม่ได้ (B-79)
  const full = a.participantIds.length >= a.capacity;
  const people = a.participantIds.map((pid) => users?.find((u) => u.id === pid) ?? { id: pid, name: "สมาชิก", tone: "sky" as const });

  return (
    <>
      <TopBar
        title={a.title}
        subtitle={cat.label}
        backHref="/activities"
        right={<IconButton aria-label="รายงานกิจกรรมนี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=activity:${a.id}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="relative">
          {a.poster ? (
            <div className="overflow-hidden rounded-xl bg-cream-deep">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img loading="lazy" decoding="async" src={a.poster} alt={`โปสเตอร์ ${a.title}`} className="max-h-96 w-full object-contain" />
            </div>
          ) : (
            <Thumb emoji={cat.emoji} tone={cat.tone} className="aspect-[16/9] h-auto w-full rounded-xl p-10" />
          )}
          <ExampleTag className="absolute left-3 top-3" />
        </div>
        <div className="flex items-center gap-2">
          {startsIn(a.startAt) ? <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-red-700">{startsIn(a.startAt)}</span> : null}
          <span className="flex-1" />
          <Button type="button" variant="secondary" size="sm" onClick={() => addToCalendar(a)}>
            <CalendarDays aria-hidden /> เพิ่มลงปฏิทิน
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(`${location.origin}/activities/${a.id}`);
                toast("คัดลอกลิงก์กิจกรรมแล้ว", "success");
              } catch {
                toast("คัดลอกลิงก์ไม่สำเร็จ", "error");
              }
            }}
          >
            <Share2 aria-hidden /> แชร์
          </Button>
        </div>
        <Card className="flex flex-col gap-2 p-4 text-sm">
          <p className="flex items-center gap-2">
            <CalendarDays className="size-5 shrink-0" aria-hidden /> {dateTime(a.startAt)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-5 shrink-0" aria-hidden /> <span translate="no">{a.place}</span>
          </p>
          <p className="flex items-center gap-2">
            <Users className="size-5 shrink-0" aria-hidden /> รับ {a.capacity} คน
          </p>
          <Capacity a={a} />
        </Card>
        {extraRows(a).length ? (
          <Card className="flex flex-col divide-y divide-line p-0 text-sm">
            {extraRows(a).map((r) => (
              <p key={r.label} className="flex items-start justify-between gap-4 px-4 py-2.5">
                <span className="shrink-0 text-ink-muted">{r.label}</span>
                <span className="text-right font-semibold text-ink">{r.value}</span>
              </p>
            ))}
          </Card>
        ) : null}
        <p className="text-ink" translate="no">
          {a.description}
        </p>
        {a.link ? (
          <Button asChild variant="secondary" size="lg" className="w-full">
            <a href={a.link} target="_blank" rel="noopener noreferrer nofollow">
              <ExternalLink aria-hidden /> {a.category === "competition" || a.category === "camp" ? "ดูรายละเอียด / สมัครที่เว็บผู้จัด" : "เปิดลิงก์"}
            </a>
          </Button>
        ) : null}
        {host ? (
          <Card asChild interactive>
            <Link href={`/users/${host.id}`} className="flex items-center gap-3 p-3">
              <Avatar name={host.name} tone={host.tone} src={host.avatar} verified={host.verified} size="sm" />
              <span className="flex-1">
                <span className="block text-sm text-ink-muted">ผู้ชวน</span>
                <span className="font-semibold">{host.name}</span>
              </span>
            </Link>
          </Card>
        ) : null}
        <section aria-labelledby="members" className="flex flex-col gap-2">
          <h2 id="members" className="font-bold">
            สมาชิก ({a.participantIds.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            {people.map((p) => (
              <Link
                key={p.id}
                href={`/users/${p.id}`}
                className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
              >
                <Avatar name={p.name} tone={p.tone} src={"avatar" in p ? p.avatar : undefined} size="xs" />
                {p.name}
              </Link>
            ))}
          </div>
        </section>
        <Notice tone="info">
          <span className="flex items-start gap-1.5">
            <HeartHandshake className="mt-0.5 size-4 shrink-0" aria-hidden />
            กิจกรรมไม่มีการเก็บเงินผ่านแอป ถ้ามีคนขอโอนเงิน ให้กดรายงาน
          </span>
        </Notice>
      </div>
      <StickyAction className="flex flex-col gap-2">
        {chatId ? (
          <Button asChild size="lg" className="w-full">
            <Link href={`/chat/${chatId}`}>
              <MessagesSquare aria-hidden /> เข้าแชทกลุ่ม
            </Link>
          </Button>
        ) : null}
        {isHost && !ended ? (
          <Button asChild variant="secondary" size="lg" className="w-full">
            <Link href={`/activities/new?edit=${a.id}`}>
              <Pencil aria-hidden /> แก้ไขกิจกรรม
            </Link>
          </Button>
        ) : null}
        {isHost ? (
          <ConfirmButton
            variant="secondary"
            size="lg"
            className="w-full"
            title="ยกเลิกกิจกรรมนี้?"
            description="กิจกรรมและแชทกลุ่มจะถูกลบ สมาชิกทุกคนได้แจ้งเตือนว่ายกเลิกแล้ว · ย้อนกลับไม่ได้"
            confirmLabel="ยกเลิกกิจกรรม"
            cancelLabel="ไม่ยกเลิก"
            onConfirm={async () => {
              if ((await cancelAct.mutate(a.id)).ok) {
                toast("ยกเลิกกิจกรรมแล้ว · แจ้งสมาชิกแล้ว", "info");
                router.replace("/activities");
              }
            }}
          >
            ยกเลิกกิจกรรม
          </ConfirmButton>
        ) : joined ? (
          <ConfirmButton
            variant="secondary"
            size="lg"
            className="w-full"
            title="ออกจากกิจกรรมนี้?"
            description="ที่ของคุณจะว่างให้คนอื่นเข้าร่วมแทน และคุณจะออกจากแชทกลุ่มด้วย ถ้าเต็มแล้วอาจกลับเข้าไม่ได้"
            confirmLabel="ออกจากกิจกรรม"
            cancelLabel="อยู่ต่อ"
            onConfirm={async () => {
              if ((await leave.mutate(a.id)).ok) toast("ออกจากกิจกรรมแล้ว", "info");
            }}
          >
            ออกจากกิจกรรม
          </ConfirmButton>
        ) : (
          <ConfirmButton
            key="join"
            size="lg"
            className="w-full"
            tone="primary"
            disabled={full}
            loading={join.pending}
            title="เข้าร่วมกิจกรรมนี้?"
            description={`“${a.title}” · ${dateTime(a.startAt)} · ${a.place} · เข้าร่วมแล้วระบบจะสร้างแชทกลุ่มให้ และสมาชิกคนอื่นเห็นชื่อคุณในรายชื่อ`}
            confirmLabel="ยืนยันเข้าร่วม"
            cancelLabel="ยังไม่เข้าร่วม"
            onConfirm={async () => {
              if ((await join.mutate(a.id)).ok) toast("เข้าร่วมแล้ว · สร้างแชทกลุ่มให้แล้ว เจอกันนะ!", "success");
            }}
          >
            {full ? "กิจกรรมเต็มแล้ว" : "เข้าร่วม"}
          </ConfirmButton>
        )}
      </StickyAction>
    </>
  );
}

/** วันที่/เวลาตามเครื่องจาก ISO → ค่าในช่อง input type=date/time */
function localParts(iso?: string): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** A3 สร้างกิจกรรม · ?edit=<id> = คนจัดแก้ไขกิจกรรม (B-79) */
export function NewActivityScreen() {
  const editId = useSearchParams().get("edit");
  const { data: act, loading } = useQuery(editId ? `activity:${editId}` : null, () => data.getActivity(editId ?? ""));
  const { data: me } = useQuery("me", () => data.getMe());
  if (editId && !act) return loading ? <PageSkeleton /> : <EmptyState goose="error" title="ไม่พบกิจกรรมนี้" />;
  if (act && me && act.hostId !== me.id) return <EmptyState goose="error" title="แก้ไขได้เฉพาะคนจัดกิจกรรม" />;
  return <ActivityForm key={act?.id ?? "new"} act={act ?? undefined} />;
}

function ActivityForm({ act }: { act?: Activity }) {
  const router = useRouter();
  const [nowMs] = useState(() => Date.now());
  const start = localParts(act?.startAt);
  const [title, setTitle] = useState(act?.title ?? "");
  const [category, setCategory] = useState<ActivityCategory>(act?.category ?? "sport");
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState(start.time || "17:00");
  const [place, setPlace] = useState(act?.place ?? "");
  const [capacity, setCapacity] = useState(act?.capacity ?? 6);
  const [description, setDescription] = useState(act?.description ?? "");
  const [poster, setPoster] = useState(act?.poster ?? "");
  const [deadline, setDeadline] = useState(localParts(act?.deadline).date);
  const [days, setDays] = useState(act?.days ?? 2);
  const [teamSize, setTeamSize] = useState(act?.teamSize ?? 3);
  const [prize, setPrize] = useState(act?.prize ?? "");
  const [link, setLink] = useState(act?.link ?? "");
  const [level, setLevel] = useState<ActivityLevel>(act?.level ?? "all");
  const [subject, setSubject] = useState(act?.subject ?? "");
  const [bring, setBring] = useState(act?.bring ?? "");
  const [ack, setAck] = useState(Boolean(act));
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createActivity);
  const update = useMutation(data.updateActivity);

  // วันนี้ตามเครื่อง (ใช้เป็นค่าต่ำสุดของช่องวันที่) · เวลาเริ่มต้องยังไม่ผ่านไป (B-77)
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const startPast = Boolean(date) && new Date(`${date}T${time || "00:00"}:00`).getTime() <= now.getTime();
  const errors = {
    title: tried && title.trim().length < 4 ? "ตั้งชื่อกิจกรรมอย่างน้อย 4 ตัวอักษร" : undefined,
    date: tried && !date ? "เลือกวันที่" : tried && startPast ? "วันเวลาเริ่มผ่านไปแล้ว เลือกใหม่" : undefined,
    place: tried && !place.trim() ? "ระบุสถานที่" : undefined,
    deadline: tried && deadline && date && deadline > date ? "ปิดรับสมัครต้องไม่เกินวันเริ่มกิจกรรม" : undefined,
    link: tried && link.trim() && !/^https?:\/\//i.test(link.trim()) ? "ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://" : undefined,
    subject: tried && category === "study_buddy" && !subject.trim() ? "ระบุวิชาที่จะอ่าน" : undefined,
    ack: tried && !ack ? "ยืนยันก่อนสร้างกิจกรรม" : undefined,
  };

  const isEvent = category === "camp" || category === "competition";
  const submit = async () => {
    setTried(true);
    if (title.trim().length < 4 || !date || startPast || !place.trim() || !ack || errors.deadline || errors.link || errors.subject) return;
    const input = {
      title: title.trim(),
      category,
      startAt: new Date(`${date}T${time || "00:00"}:00`).toISOString(),
      place: place.trim(),
      capacity,
      description: description.trim(),
      poster: (isEvent && poster) || undefined,
      deadline: isEvent && deadline ? new Date(`${deadline}T23:59:00`).toISOString() : undefined,
      days: category === "camp" ? days : undefined,
      teamSize: category === "competition" ? teamSize : undefined,
      prize: category === "competition" ? prize.trim() || undefined : undefined,
      link: isEvent ? link.trim() || undefined : undefined,
      level: category === "sport" || category === "exercise" || category === "study_buddy" ? level : undefined,
      subject: category === "study_buddy" ? subject.trim() : undefined,
      bring: category === "study_buddy" ? undefined : bring.trim() || undefined,
    };
    if (act) {
      if ((await update.mutate(act.id, input)).ok) {
        toast("บันทึกการแก้ไขแล้ว", "success");
        router.replace(`/activities/${act.id}`);
      }
      return;
    }
    const res = await create.mutate(input);
    if (res.ok) {
      toast("สร้างกิจกรรมแล้ว", "success");
      router.replace(`/activities/${res.value.id}`);
    }
  };

  return (
    <FlowPage
      title={act ? "แก้ไขกิจกรรม" : "สร้างกิจกรรม"}
      backHref={act ? `/activities/${act.id}` : "/activities"}
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending || update.pending}>
            {act ? "บันทึกการแก้ไข" : "สร้างกิจกรรม"}
          </Button>
        </StickyAction>
      }
    >
      <FormSection>
        <Field label="ชื่อกิจกรรม" htmlFor="ac-title" error={errors.title}>
          <Input id="ac-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น แบดมินตันเย็นวันศุกร์" aria-invalid={Boolean(errors.title)} maxLength={60} />
        </Field>
        <div className={act ? "hidden" : "flex flex-col gap-2"}>
          <span className="text-base font-semibold">หมวด</span>
          <div role="radiogroup" aria-label="หมวดกิจกรรม" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {ACTIVITY_CATEGORIES.map((c) => (
              <Chip key={c.key} role="radio" selected={category === c.key} onClick={() => setCategory(c.key)} icon={<ArtGlyph emoji={c.emoji} />} className="h-10 shrink-0 px-3.5">
                {c.label}
              </Chip>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="เลือกวันที่เร็วๆ">
          {[0, 1, 2, 7].map((n) => {
            const d = new Date(nowMs + n * 86400000);
            const v = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            return (
              <Chip key={n} selected={date === v} onClick={() => setDate(v)} className="h-8 px-3 text-sm">
                {n === 0 ? "วันนี้" : n === 1 ? "พรุ่งนี้" : n === 2 ? "มะรืนนี้" : "สัปดาห์หน้า"}
              </Chip>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="วันที่" htmlFor="ac-date" error={errors.date}>
            <Input id="ac-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
          </Field>
          <Field label="เวลา" htmlFor="ac-time">
            <Input id="ac-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <Field label="สถานที่" htmlFor="ac-place" error={errors.place}>
          <Input id="ac-place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="เช่น โรงยิม คอร์ต 2" aria-invalid={Boolean(errors.place)} />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <span className="text-base font-semibold">จำนวนคนที่รับ</span>
          <QtyStepper value={capacity} onChange={setCapacity} min={2} max={50} label="จำนวนคน" />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="จำนวนคนยอดนิยม">
          {[4, 6, 10, 20].map((n) => (
            <Chip key={n} selected={capacity === n} onClick={() => setCapacity(n)} className="h-8 px-3 text-sm">
              {n} คน
            </Chip>
          ))}
        </div>
        {isEvent ? <PosterPicker id="ac-poster" label={category === "camp" ? "โปสเตอร์ค่าย" : "โปสเตอร์รายการแข่งขัน"} value={poster} onChange={setPoster} hint="ภาพแนวตั้งหรือแนวนอนก็ได้" /> : null}
        {isEvent ? (
          <Field label="ปิดรับสมัคร" htmlFor="ac-deadline" optional error={errors.deadline}>
            <Input id="ac-deadline" type="date" value={deadline} max={date || undefined} onChange={(e) => setDeadline(e.target.value)} aria-invalid={Boolean(errors.deadline)} />
          </Field>
        ) : null}
        {category === "camp" ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-base font-semibold">ระยะเวลา (วัน)</span>
            <QtyStepper value={days} onChange={setDays} min={1} max={30} label="จำนวนวัน" />
          </div>
        ) : null}
        {category === "competition" ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-base font-semibold">คนต่อทีม</span>
              <QtyStepper value={teamSize} onChange={setTeamSize} min={1} max={10} label="คนต่อทีม" />
            </div>
            <Field label="รางวัล" htmlFor="ac-prize" optional>
              <Input id="ac-prize" value={prize} onChange={(e) => setPrize(e.target.value)} placeholder="เช่น เงินรางวัล 10,000 บาท + เกียรติบัตร" />
            </Field>
          </>
        ) : null}
        {isEvent ? (
          <Field label="ลิงก์สมัคร / รายละเอียด" htmlFor="ac-link" optional error={errors.link}>
            <Input id="ac-link" type="url" inputMode="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-invalid={Boolean(errors.link)} />
          </Field>
        ) : null}
        {category === "study_buddy" ? (
          <Field label="วิชา / เนื้อหาที่จะอ่าน" htmlFor="ac-subject" error={errors.subject}>
            <Input id="ac-subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="เช่น Calculus 2 บทที่ 5–8" aria-invalid={Boolean(errors.subject)} />
          </Field>
        ) : null}
        {category === "sport" || category === "exercise" || category === "study_buddy" ? (
          <div className="flex flex-col gap-2">
            <span className="text-base font-semibold">ระดับ</span>
            <div role="radiogroup" aria-label="ระดับ" className="flex flex-wrap gap-2">
              {LEVELS.map((l) => (
                <Chip key={l.key} role="radio" selected={level === l.key} onClick={() => setLevel(l.key)} className="h-9 px-3.5">
                  {l.label}
                </Chip>
              ))}
            </div>
          </div>
        ) : null}
        {category !== "study_buddy" ? (
          <Field label={category === "sport" || category === "exercise" ? "อุปกรณ์ที่ต้องเตรียม" : "ของที่ต้องเตรียม"} htmlFor="ac-bring" optional>
            <Input id="ac-bring" value={bring} onChange={(e) => setBring(e.target.value)} placeholder={category === "camp" ? "เช่น ชุดลำลอง ถุงนอน ขวดน้ำ" : "เช่น รองเท้า ผ้าเช็ดตัว"} />
          </Field>
        ) : null}
        <Field label="รายละเอียด" htmlFor="ac-desc" optional>
          <Textarea id="ac-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="ต้องเตรียมอะไร ระดับฝีมือ" maxLength={300} />
        </Field>
      </FormSection>
      <RuleAck id="ac-ack" checked={ack} onChange={setAck} error={errors.ack}>
        กิจกรรมนี้ไม่เก็บเงิน และไม่เกี่ยวกับการทุจริตการศึกษา
      </RuleAck>
    </FlowPage>
  );
}
