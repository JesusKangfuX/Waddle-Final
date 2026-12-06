"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Flag, HeartHandshake, MapPin, Plus, Users } from "lucide-react";
import { data, useMutation, useQuery, type Activity, type ActivityCategory } from "@/lib/data";
import { dateTime } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RuleAck } from "@/components/ui/rule-ack";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Thumb } from "@/components/ui/thumb-art";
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
      <span className={cn("text-sm font-semibold", full ? "text-red-700" : "text-ink")}>
        {full ? "เต็มแล้ว" : `${n}/${a.capacity} คน`}
      </span>
    </div>
  );
}

function ActivityCard({ a, joined }: { a: Activity; joined: boolean }) {
  const cat = activityCategory(a.category);
  return (
    <Card asChild interactive>
      <Link href={`/activities/${a.id}`} className="flex flex-col gap-3 p-4">
        <div className="flex items-start gap-3">
          <Thumb icon={cat.icon} tone={cat.tone} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="sky" size="sm">
                {cat.label}
              </Badge>
              {joined ? (
                <Badge tone="grass" size="sm">
                  เข้าร่วมแล้ว
                </Badge>
              ) : null}
            </div>
            <p className="mt-1 font-bold text-ink">{a.title}</p>
            <p className="flex items-center gap-1 text-sm text-ink-muted">
              <CalendarDays className="size-4 shrink-0" aria-hidden /> {dateTime(a.startAt)}
            </p>
            <p className="flex items-center gap-1 text-sm text-ink-muted">
              <MapPin className="size-4 shrink-0" aria-hidden /> <span className="truncate">{a.place}</span>
            </p>
          </div>
        </div>
        <Capacity a={a} />
      </Link>
    </Card>
  );
}

/** A1 บอร์ดหาเพื่อนทำกิจกรรม (ไม่เกี่ยวกับเงิน) */
export function ActivitiesScreen() {
  const [category, setCategory] = useState<ActivityCategory | "all">("all");
  const { data: activities, loading } = useQuery(`activities:${category}`, () => data.listActivities(category));
  const { data: me } = useQuery("me", () => data.getMe());

  return (
    <FlowPage
      title="หาเพื่อนทำกิจกรรม"
      subtitle={<ExampleTag label="กิจกรรมตัวอย่าง" className="mt-0.5" />}
      goose="activity"
      intro={
        <>
          <span className="block font-bold text-ink">ชวนกันไปค่าย แข่ง เล่นกีฬา อ่านหนังสือ</span>
          บอร์ดนี้ไม่มีการเก็บเงิน
        </>
      }
      action={
        <StickyAction>
          <Button asChild size="lg" className="w-full">
            <Link href="/activities/new">
              <Plus aria-hidden /> สร้างกิจกรรม
            </Link>
          </Button>
        </StickyAction>
      }
    >
      <div role="group" aria-label="หมวดกิจกรรม" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
        <Chip selected={category === "all"} onClick={() => setCategory("all")}>
          ทั้งหมด
        </Chip>
        {ACTIVITY_CATEGORIES.map((c) => (
          <Chip key={c.key} selected={category === c.key} onClick={() => setCategory(c.key)} icon={<c.icon aria-hidden />}>
            {c.label}
          </Chip>
        ))}
      </div>
      {loading && !activities ? (
        <ListSkeleton rows={3} />
      ) : activities && activities.length > 0 ? (
        <div className="flex flex-col gap-3">
          {activities.map((a) => (
            <ActivityCard key={a.id} a={a} joined={Boolean(me && a.participantIds.includes(me.id))} />
          ))}
        </div>
      ) : (
        <EmptyState goose="empty" title="ยังไม่มีกิจกรรมหมวดนี้" description="เป็นคนแรกที่ชวนเพื่อนเลย" />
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

  if (loading && !a) return <PageSkeleton />;
  if (!a) return <EmptyState goose="error" title="ไม่พบกิจกรรมนี้" />;
  const cat = activityCategory(a.category);
  const host = users?.find((u) => u.id === a.hostId);
  const joined = Boolean(me && a.participantIds.includes(me.id));
  const isHost = me?.id === a.hostId;
  const full = a.participantIds.length >= a.capacity;
  const people = a.participantIds.map((pid) => users?.find((u) => u.id === pid) ?? { id: pid, name: "สมาชิก", tone: "sky" as const });

  return (
    <>
      <TopBar
        title={a.title}
        subtitle={cat.label}
        backHref="/activities"
        right={<IconButton aria-label="รายงานกิจกรรมนี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=user:${a.hostId}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="relative">
          <Thumb icon={cat.icon} tone={cat.tone} className="aspect-[16/9] h-auto w-full rounded-xl p-10" />
          <ExampleTag className="absolute left-3 top-3" />
        </div>
        <Card className="flex flex-col gap-2 p-4 text-sm">
          <p className="flex items-center gap-2">
            <CalendarDays className="size-5 shrink-0" aria-hidden /> {dateTime(a.startAt)}
          </p>
          <p className="flex items-center gap-2">
            <MapPin className="size-5 shrink-0" aria-hidden /> {a.place}
          </p>
          <p className="flex items-center gap-2">
            <Users className="size-5 shrink-0" aria-hidden /> รับ {a.capacity} คน
          </p>
          <Capacity a={a} />
        </Card>
        <p className="text-ink">{a.description}</p>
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
              <span key={p.id} className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm">
                <Avatar name={p.name} tone={p.tone} src={"avatar" in p ? p.avatar : undefined} size="xs" />
                {p.name}
              </span>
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
      {!isHost ? (
        <StickyAction>
          {joined ? (
            <ConfirmButton
              variant="secondary"
              size="lg"
              className="w-full"
              title="ออกจากกิจกรรมนี้?"
              description="ที่ของคุณจะว่างให้คนอื่นเข้าร่วมแทน ถ้าเต็มแล้วอาจกลับเข้าไม่ได้"
              confirmLabel="ออกจากกิจกรรม"
              cancelLabel="อยู่ต่อ"
              onConfirm={async () => {
                if ((await leave.mutate(a.id)).ok) toast("ออกจากกิจกรรมแล้ว", "info");
              }}
            >
              ออกจากกิจกรรม
            </ConfirmButton>
          ) : (
            <Button
              size="lg"
              className="w-full"
              disabled={full}
              loading={join.pending}
              onClick={async () => {
                if ((await join.mutate(a.id)).ok) toast("เข้าร่วมแล้ว เจอกันนะ!", "success");
              }}
            >
              {full ? "กิจกรรมเต็มแล้ว" : "เข้าร่วม"}
            </Button>
          )}
        </StickyAction>
      ) : null}
    </>
  );
}

/** A3 สร้างกิจกรรม */
export function NewActivityScreen() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ActivityCategory>("sport");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("17:00");
  const [place, setPlace] = useState("");
  const [capacity, setCapacity] = useState(6);
  const [description, setDescription] = useState("");
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createActivity);

  const errors = {
    title: tried && title.trim().length < 4 ? "ตั้งชื่อกิจกรรมอย่างน้อย 4 ตัวอักษร" : undefined,
    date: tried && !date ? "เลือกวันที่" : undefined,
    place: tried && !place.trim() ? "ระบุสถานที่" : undefined,
    ack: tried && !ack ? "ยืนยันก่อนสร้างกิจกรรม" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (title.trim().length < 4 || !date || !place.trim() || !ack) return;
    const res = await create.mutate({
      title: title.trim(),
      category,
      startAt: new Date(`${date}T${time || "00:00"}:00`).toISOString(),
      place: place.trim(),
      capacity,
      description: description.trim(),
    });
    if (res.ok) {
      toast("สร้างกิจกรรมแล้ว", "success");
      router.replace(`/activities/${res.value.id}`);
    }
  };

  return (
    <FlowPage
      title="สร้างกิจกรรม"
      backHref="/activities"
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending}>
            สร้างกิจกรรม
          </Button>
        </StickyAction>
      }
    >
      <FormSection>
        <Field label="ชื่อกิจกรรม" htmlFor="ac-title" error={errors.title}>
          <Input id="ac-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น แบดมินตันเย็นวันศุกร์" aria-invalid={Boolean(errors.title)} maxLength={60} />
        </Field>
        <Field label="หมวด" htmlFor="ac-cat">
          <Select id="ac-cat" value={category} onChange={(e) => setCategory(e.target.value as ActivityCategory)}>
            {ACTIVITY_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="วันที่" htmlFor="ac-date" error={errors.date}>
            <Input id="ac-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-invalid={Boolean(errors.date)} />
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
