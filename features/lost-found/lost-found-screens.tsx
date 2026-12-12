"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Clock, Flag, Gem, MapPin, MessageCircle, Pencil, Plus, Truck } from "lucide-react";
import { data, useMutation, useQuery, type LostFoundPost } from "@/lib/data";
import { dateTime, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { FlowPage, FormSection } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PageSkeleton, ListSkeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RatingStars } from "@/components/ui/task-bits";
import { Thumb } from "@/components/ui/thumb-art";
import { useCapabilities } from "@/components/ui/access";
import { TopBar } from "@/components/ui/top-bar";
import { LF_CATEGORIES, lfCategory } from "@/features/lost-found/lf-meta";

const VALUABLE_RULE = "คนรับงานถือของมีค่าไม่ได้ — นัดคืนกันเองที่จุดนัดรับ หรือส่งจุดรับของหายของมหาวิทยาลัย";

function PostCard({ post }: { post: LostFoundPost }) {
  const cat = lfCategory(post.category);
  return (
    <Card asChild interactive className={post.status === "resolved" ? "opacity-70" : undefined}>
      <Link href={`/lost-found/${post.id}`} className="flex items-start gap-3 p-3">
        <Thumb emoji={cat.emoji} tone={post.type === "lost" ? "red" : "grass"} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={post.type === "lost" ? "red" : "grass"} size="sm">
              {post.type === "lost" ? "ของหาย" : "เจอของ"}
            </Badge>
            {post.valuable ? (
              <Badge tone="sun" size="sm">
                <Gem /> ของมีค่า
              </Badge>
            ) : null}
            {post.status === "resolved" ? <Badge size="sm">คืนแล้ว</Badge> : null}
          </div>
          <p className="mt-1 font-bold text-ink" translate="no">
            {post.title}
          </p>
          <p className="flex items-center gap-1 text-sm text-ink-muted">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate" translate="no">
              {post.place}
            </span>{" "}
            · {timeAgo(post.at)}
          </p>
        </div>
      </Link>
    </Card>
  );
}

/** LF1 บอร์ด Lost & Found */
export function LostFoundBoardScreen() {
  const { data: posts, loading } = useQuery("lostfound", () => data.listLostFound());
  const { caps: accCaps, known: accKnown, guest: accGuest } = useCapabilities();
  const outsider = accKnown && !accGuest && !accCaps.isKmutt; // B-35: ลงประกาศได้เฉพาะคน มจธ. (D-123)
  const list = (type: "lost" | "found") => {
    const items = posts?.filter((p) => p.type === type) ?? [];
    if (loading && !posts) return <ListSkeleton rows={3} />;
    if (items.length === 0) return <EmptyState goose="searching" title={type === "lost" ? "ยังไม่มีใครแจ้งของหาย" : "ยังไม่มีใครเจอของ"} description="ลงประกาศได้ที่ปุ่มด้านล่าง" />;
    return (
      <div className="flex flex-col gap-3">
        {items.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
    );
  };
  return (
    <FlowPage
      title="ของหาย / เจอของ"
      subtitle={<ExampleTag label="ประกาศตัวอย่าง" className="mt-0.5" />}
      goose="searching"
      intro={
        <>
          <span className="block font-bold text-ink">ช่วยกันตามหาของ</span>
          {VALUABLE_RULE}
        </>
      }
      action={
        outsider ? undefined : (
          <StickyAction>
            <Button asChild size="lg" className="w-full">
              <Link href="/lost-found/new">
                <Plus aria-hidden /> ลงประกาศ
              </Link>
            </Button>
          </StickyAction>
        )
      }
    >
      <Tabs defaultValue="lost">
        <TabsList>
          <TabsTrigger value="lost">ของหาย</TabsTrigger>
          <TabsTrigger value="found">เจอของ</TabsTrigger>
        </TabsList>
        <TabsContent value="lost">{list("lost")}</TabsContent>
        <TabsContent value="found">{list("found")}</TabsContent>
      </Tabs>
    </FlowPage>
  );
}

/** LF2 ลงประกาศ */
export function LostFoundNewScreen() {
  // ?edit=<id> = แก้ไขประกาศของตัวเอง (B-79)
  const editId = useSearchParams().get("edit");
  const { data: post, loading } = useQuery(editId ? `lf:${editId}` : null, () => data.getLostFound(editId ?? ""));
  const { data: me } = useQuery("me", () => data.getMe());
  if (editId && !post) return loading ? <PageSkeleton /> : <EmptyState goose="error" title="ไม่พบประกาศนี้" />;
  if (post && me && post.posterId !== me.id) return <EmptyState goose="error" title="แก้ไขได้เฉพาะประกาศของคุณ" />;
  return <LostFoundForm key={post?.id ?? "new"} post={post ?? undefined} />;
}

function LostFoundForm({ post }: { post?: LostFoundPost }) {
  const router = useRouter();
  const [type, setType] = useState<"lost" | "found">(post?.type ?? "lost");
  const [title, setTitle] = useState(post?.title ?? "");
  const [category, setCategory] = useState<LostFoundPost["category"]>(post?.category ?? "other");
  const [place, setPlace] = useState(post?.place ?? "");
  const [description, setDescription] = useState(post?.description ?? "");
  const [valuable, setValuable] = useState(post?.valuable ?? false);
  const [tried, setTried] = useState(false);
  const create = useMutation(data.createLostFound);
  const update = useMutation(data.updateLostFound);
  const isValuable = valuable || lfCategory(category).valuable;

  const errors = {
    title: tried && title.trim().length < 3 ? "ตั้งชื่อประกาศอย่างน้อย 3 ตัวอักษร" : undefined,
    place: tried && !place.trim() ? "ระบุสถานที่" : undefined,
  };

  const submit = async () => {
    setTried(true);
    if (title.trim().length < 3 || !place.trim()) return;
    const input = { type, title: title.trim(), category, place: place.trim(), description: description.trim(), valuable: isValuable };
    if (post) {
      if ((await update.mutate(post.id, input)).ok) {
        toast("บันทึกการแก้ไขแล้ว", "success");
        router.replace(`/lost-found/${post.id}`);
      }
      return;
    }
    const res = await create.mutate(input);
    if (res.ok) {
      toast("ลงประกาศแล้ว", "success");
      router.replace(`/lost-found/${res.value.id}`);
    }
  };

  return (
    <FlowPage
      title={post ? "แก้ไขประกาศ" : "ลงประกาศ"}
      backHref={post ? `/lost-found/${post.id}` : "/lost-found"}
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={create.pending || update.pending}>
            {post ? "บันทึกการแก้ไข" : "ลงประกาศ"}
          </Button>
        </StickyAction>
      }
    >
      {post ? null : (
        <div role="radiogroup" aria-label="ประเภทประกาศ" className="grid grid-cols-2 gap-2">
          <Chip role="radio" selected={type === "lost"} onClick={() => setType("lost")} className="h-12 justify-center">
            ฉันทำของหาย
          </Chip>
          <Chip role="radio" selected={type === "found"} onClick={() => setType("found")} className="h-12 justify-center">
            ฉันเจอของ
          </Chip>
        </div>
      )}
      <FormSection>
        <Field label="ชื่อประกาศ" htmlFor="lf-title" error={errors.title}>
          <Input id="lf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น กระบอกน้ำสีฟ้า สติกเกอร์แมว" aria-invalid={Boolean(errors.title)} maxLength={60} />
        </Field>
        <Field label="ประเภทของ" htmlFor="lf-cat">
          <Select id="lf-cat" value={category} onChange={(e) => setCategory(e.target.value as LostFoundPost["category"])}>
            {LF_CATEGORIES.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={type === "lost" ? "หายที่ไหน" : "เจอที่ไหน"} htmlFor="lf-place" error={errors.place}>
          <Input id="lf-place" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="เช่น โรงอาหารกลาง ช่วงเที่ยง" aria-invalid={Boolean(errors.place)} />
        </Field>
        <Field label="รายละเอียด" htmlFor="lf-desc" optional hint="อย่าใส่ข้อมูลที่ใช้ยืนยันความเป็นเจ้าของทั้งหมด เก็บไว้ถามตอนคืน">
          <Textarea id="lf-desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
        </Field>
        <label htmlFor="lf-valuable" className="flex items-start gap-3 text-base">
          <Checkbox id="lf-valuable" checked={isValuable} disabled={lfCategory(category).valuable} onCheckedChange={(v) => setValuable(v === true)} className="mt-0.5" />
          <span>
            เป็นของมีค่า
            <span className="block text-sm text-ink-muted">กระเป๋าเงิน บัตร มือถือ หูฟัง ฯลฯ</span>
          </span>
        </label>
      </FormSection>
      {isValuable ? (
        <Notice tone="safety" title="ของมีค่า: คนรับงานช่วยส่งไม่ได้">
          {VALUABLE_RULE}
        </Notice>
      ) : (
        <Notice tone="info">ของทั่วไปให้คนรับงานช่วยส่งคืนได้จากหน้ารายละเอียดประกาศ</Notice>
      )}
    </FlowPage>
  );
}

/** LF3 รายละเอียดประกาศ */
export function LostFoundDetailScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: post, loading } = useQuery(`lf:${id}`, () => data.getLostFound(id));
  const posterId = post?.posterId;
  const { data: poster } = useQuery(posterId ? `user:${posterId}` : null, () => data.getUser(posterId ?? ""));
  const { data: me } = useQuery("me", () => data.getMe());
  const openThread = useMutation(data.openThread);
  const resolve = useMutation(data.resolveLostFound);
  const remove = useMutation(data.deleteLostFound);
  const { caps, known, guest } = useCapabilities();
  const outsider = known && !guest && !caps.isKmutt;

  if (loading && !post) return <PageSkeleton />;
  if (!post)
    return (
      <>
        <TopBar title="ของหาย" backHref="/lost-found" />
        <EmptyState goose="error" title="ไม่พบประกาศนี้" />
      </>
    );
  const cat = lfCategory(post.category);
  const mine = post.posterId === me?.id;

  return (
    <>
      <TopBar
        title={post.type === "lost" ? "ของหาย" : "เจอของ"}
        backHref="/lost-found"
        right={<IconButton aria-label="รายงานประกาศนี้" size="icon-sm" icon={<Flag />} onClick={() => router.push(`/report?target=lostfound:${post.id}`)} />}
      />
      <div className="flex flex-col gap-4 px-4 pb-action">
        <div className="relative">
          <Thumb emoji={cat.emoji} tone={post.type === "lost" ? "red" : "grass"} className="aspect-[16/10] h-auto w-full rounded-xl p-10" />
          <ExampleTag className="absolute left-3 top-3" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={post.type === "lost" ? "red" : "grass"}>{post.type === "lost" ? "ของหาย" : "เจอของ"}</Badge>
          <Badge>{cat.label}</Badge>
          {post.valuable ? (
            <Badge tone="sun">
              <Gem /> ของมีค่า
            </Badge>
          ) : null}
          {post.status === "resolved" ? <Badge tone="ink">คืนแล้ว</Badge> : null}
        </div>
        <h2 className="font-display text-2xl font-bold" translate="no">
          {post.title}
        </h2>
        <div className="flex flex-col gap-1 text-sm text-ink-soft">
          <p className="flex items-center gap-1.5">
            <MapPin className="size-4" aria-hidden /> <span translate="no">{post.place}</span>
          </p>
          <p className="flex items-center gap-1.5">
            <Clock className="size-4" aria-hidden /> {dateTime(post.at)}
          </p>
        </div>
        {post.description ? (
          <p className="text-ink" translate="no">
            {post.description}
          </p>
        ) : null}
        {poster ? (
          <Card asChild interactive>
            <Link href={`/users/${poster.id}`} className="flex items-center gap-3 p-3">
              <Avatar name={poster.name} tone={poster.tone} src={poster.avatar} verified={poster.verified} size="sm" />
              <span className="flex-1">
                <span className="block font-semibold">{poster.name}</span>
                <span className="text-sm text-ink-muted">{poster.faculty}</span>
              </span>
              <RatingStars value={poster.rating} />
            </Link>
          </Card>
        ) : null}
        {post.valuable ? (
          <Notice tone="safety" title="ของมีค่า">
            {VALUABLE_RULE}
          </Notice>
        ) : null}
        {mine && post.status === "open" ? (
          <Button asChild variant="secondary" size="sm" className="self-center">
            <Link href={`/lost-found/new?edit=${post.id}`}>
              <Pencil aria-hidden /> แก้ไขประกาศ
            </Link>
          </Button>
        ) : null}
        {mine ? (
          <ConfirmButton
            variant="ghost"
            size="sm"
            className="self-center text-red-600"
            title="ลบประกาศนี้?"
            description="ประกาศจะหายจากรายการทันที · ย้อนกลับไม่ได้"
            confirmLabel="ลบประกาศ"
            cancelLabel="ไม่ลบ"
            onConfirm={async () => {
              if ((await remove.mutate(post.id)).ok) {
                toast("ลบประกาศแล้ว", "info");
                router.replace("/lost-found");
              }
            }}
          >
            ลบประกาศ
          </ConfirmButton>
        ) : null}
      </div>
      {post.status === "open" ? (
        <StickyAction className="flex gap-3">
          {mine ? (
            <ConfirmButton
              size="lg"
              className="flex-1"
              tone="primary"
              title="ได้ของคืนแล้ว ปิดประกาศ?"
              description="ประกาศจะขึ้นว่า “คืนแล้ว” และไม่รับการติดต่อเพิ่ม · เปิดใหม่ไม่ได้"
              confirmLabel="ปิดประกาศ"
              cancelLabel="ยังไม่ปิด"
              onConfirm={async () => {
                if ((await resolve.mutate(post.id)).ok) toast("ปิดประกาศแล้ว ดีใจด้วย!", "success");
              }}
            >
              ได้คืนแล้ว · ปิดประกาศ
            </ConfirmButton>
          ) : (
            <>
              {/* B-63: ส่งพัสดุในมอ = เฉพาะคน มจธ. → คนนอกไม่เห็นปุ่มที่กดแล้วเจอกำแพง */}
              {!post.valuable && !outsider ? (
                <Button asChild variant="secondary" size="lg" className="flex-1">
                  <Link href={`/parcel?item=${encodeURIComponent(post.title)}`}>
                    <Truck aria-hidden /> ให้คนรับงานส่ง
                  </Link>
                </Button>
              ) : null}
              <Button
                size="lg"
                className="flex-1"
                loading={openThread.pending}
                onClick={async () => {
                  const res = await openThread.mutate({ lostFoundId: post.id, userId: post.posterId, title: post.title });
                  if (res.ok) router.push(`/chat/${res.value}`);
                }}
              >
                <MessageCircle aria-hidden />
                {post.type === "lost" ? "ฉันเจอ" : "นี่ของฉัน"}
              </Button>
            </>
          )}
        </StickyAction>
      ) : null}
    </>
  );
}
