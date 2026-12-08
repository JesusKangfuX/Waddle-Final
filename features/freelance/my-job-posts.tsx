"use client";

import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { data, useMutation, useQuery, type JobPost, type Task } from "@/lib/data";
import { toast } from "@/lib/toast";
import { RowMenu } from "@/components/ui/row-menu";
import { baht, timeAgo } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { jobPriceShort, SKILL_EMOJI, typeLabel } from "@/lib/skills";
import { ArtIcon } from "@/components/ui/art-icon";
import { Badge } from "@/components/ui/badge";
import { AddRow } from "@/components/ui/add-row";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";
import { TaskArt } from "@/components/ui/task-art";
import { cn } from "@/lib/utils";

/** โพสต์หาฟรีแลนซ์ของฉัน (แท็บงานของฉัน) — แสดงเฉพาะที่ยังรอเลือกข้อเสนอ */
export function MyJobPostsList({ empty = false }: { empty?: boolean } = {}) {
  const { data: posts } = useQuery("my-job-posts", () => data.listMyJobPosts());
  const open = (posts ?? []).filter((p) => p.status === "open");
  if (!open.length)
    return empty ? (
      <EmptyState
        goose="empty"
        title="ไม่มีโพสต์หาฟรีแลนซ์ที่เปิดอยู่"
        description="บอกว่าอยากได้อะไร ให้ฟรีแลนซ์ส่งราคามาเสนอ"
        action={
          <Button asChild>
            <Link href="/freelance/post">
              <Plus aria-hidden /> โพสต์งาน
            </Link>
          </Button>
        }
      />
    ) : null;
  return (
    <section className="flex flex-col gap-2" aria-labelledby="mine-job-posts">
      <h2 id="mine-job-posts" className="text-sm font-semibold text-ink-muted">
        โพสต์หาฟรีแลนซ์ที่รอเลือกข้อเสนอ
      </h2>
      <ul className="flex flex-col gap-2">
        {open.map((p) => (
          <li key={p.id}>
            <PostRow post={p} menu />
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * แท็บ "ของฉัน" ในบอร์ดงาน — แยกตามบอร์ด (D-097)
 * ฟรีแลนซ์: ทุกโพสต์หาฟรีแลนซ์ของฉัน (เปิดรับ / จ้างแล้ว / ปิดแล้ว) + ปุ่มโพสต์งานใหม่
 * งานในมอ: งานในมอของฉันที่รอคนรับ (มีข้อเสนอค่าหิ้วกี่อัน) + ปุ่มฝากงานใหม่
 */
export function MyJobPostsAll({ scope }: { scope: "freelance" | "campus" }) {
  const { data: posts, loading } = useQuery("my-job-posts", () => data.listMyJobPosts());
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const waiting = (tasks ?? []).filter((t) => t.status === "open" && !t.antId && t.kind !== "freelance");
  if (loading && !posts) return <ListSkeleton rows={2} />;

  if (scope === "campus")
    return waiting.length ? (
      <>
        <AddRow href="/campus" label="ฝากงานใหม่" />
        <section className="flex flex-col gap-2" aria-labelledby="mine-campus">
          <h2 id="mine-campus" className="text-sm font-semibold text-ink-muted">
            งานในมอที่รอคนรับ ({waiting.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {waiting.map((t) => (
              <li key={t.id}>
                <CampusRow task={t} />
              </li>
            ))}
          </ul>
        </section>
      </>
    ) : (
      <EmptyState
        goose="empty"
        title="ไม่มีงานในมอที่รอคนรับ"
        description="ฝากงานแล้ว งานที่ยังไม่มีคนรับจะอยู่ที่นี่ พร้อมจำนวนข้อเสนอค่าหิ้ว"
        action={
          <Button asChild>
            <Link href="/campus">
              <Plus aria-hidden /> ฝากงาน
            </Link>
          </Button>
        }
      />
    );

  if (!posts?.length)
    return (
      <EmptyState
        goose="empty"
        title="ยังไม่ได้โพสต์งาน"
        description="บอกว่าอยากได้อะไร ให้ฟรีแลนซ์ส่งราคามาเสนอ แล้วเลือกข้อเสนอที่ชอบ"
        action={
          <Button asChild>
            <Link href="/freelance/post">
              <Plus aria-hidden /> โพสต์งาน
            </Link>
          </Button>
        }
      />
    );
  const open = posts.filter((p) => p.status === "open").length;
  return (
    <>
      <AddRow href="/freelance/post" label="โพสต์งานใหม่" />
      <section className="flex flex-col gap-2" aria-labelledby="mine-freelance">
        <h2 id="mine-freelance" className="text-sm font-semibold text-ink-muted">
          โพสต์หาฟรีแลนซ์ ({posts.length}){open ? ` · เปิดรับข้อเสนอ ${open}` : ""}
        </h2>
        <ul className="flex flex-col gap-2">
          {posts.map((p) => (
            <li key={p.id}>
              <PostRow post={p} showTime />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** งานในมอของฉันที่ยังไม่มีคนรับ — บอกจำนวนข้อเสนอค่าหิ้วที่รอเลือก */
function CampusRow({ task }: { task: Task }) {
  const bids = task.bids?.filter((b) => b.status === "active").length ?? 0;
  return (
    <Link href={`/tasks/${task.id}`} className="press flex items-center gap-3 rounded-[22px] bg-white p-3 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <TaskArt task={task} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-ink">{task.title}</span>
        <span className="block truncate text-xs text-ink-muted">
          {taskKindLabel(task)} · ค่าหิ้ว {task.openPrice ? "รอข้อเสนอ" : baht(task.fee)} · {timeAgo(task.createdAt)}
        </span>
      </span>
      {bids ? (
        <Badge tone="orange" size="sm">
          {bids} ข้อเสนอ
        </Badge>
      ) : (
        <Badge size="sm">รอคนรับ</Badge>
      )}
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

function PostRow({ post, showTime = false, menu = false }: { post: JobPost; showTime?: boolean; menu?: boolean }) {
  const { data: proposals } = useQuery(post.status === "open" ? `proposals:${post.id}` : null, () => data.listProposals(post.id));
  const remove = useMutation(data.deleteJobPost);
  const count = proposals?.filter((p) => p.status === "active").length ?? 0;
  const done = post.status !== "open";
  const row = (
    <Link href={`/freelance/jobs/${post.id}`} className="press flex min-w-0 flex-1 items-center gap-3 rounded-[22px] p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-2xl", done ? "bg-cream-deep" : "bg-cream")}>
        <ArtIcon emoji={SKILL_EMOJI[post.category]} muted={done} className="size-8" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate font-semibold", done ? "text-ink-soft" : "text-ink")}>{post.title}</span>
        <span className="block truncate text-xs text-ink-muted">
          {typeLabel(post)} · {jobPriceShort(post)}
          {showTime ? ` · ${timeAgo(post.createdAt)}` : ""}
        </span>
      </span>
      {post.status === "hired" ? (
        <Badge tone="grass" size="sm">
          จ้างแล้ว
        </Badge>
      ) : post.status === "closed" ? (
        <Badge size="sm">ปิดแล้ว</Badge>
      ) : count ? (
        <Badge tone="orange" size="sm">
          {count} ข้อเสนอ
        </Badge>
      ) : (
        <Badge size="sm">รอข้อเสนอ</Badge>
      )}
      {menu ? null : <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />}
    </Link>
  );
  return (
    <div className="flex items-center rounded-[22px] bg-white pr-1.5 shadow-soft">
      {row}
      {menu && post.status === "open" ? (
        <RowMenu
          title={post.title}
          editHref={`/freelance/post?edit=${post.id}`}
          editNote={`แก้แล้วโพสต์อัปเดตทันที${count ? ` · ข้อเสนอเดิม ${count} รายการจะถูกปิด` : ""} ฟรีแลนซ์ต้องดูรายละเอียดใหม่ก่อนเสนอ`}
          deleteDescription="โพสต์หายจากบอร์ด ข้อเสนอทั้งหมดถูกปิด · ลบแล้วกู้คืนไม่ได้"
          onDelete={async () => {
            const ok = (await remove.mutate(post.id)).ok;
            if (ok) toast("ลบโพสต์แล้ว", "success");
            return ok;
          }}
        />
      ) : null}
    </div>
  );
}
