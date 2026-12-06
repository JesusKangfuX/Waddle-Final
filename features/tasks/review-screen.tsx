"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Star } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PageSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const TAGS = ["ตรงเวลา", "ของครบ", "สุภาพ", "สื่อสารดี", "แพ็กดี"];
const LABELS = ["", "ควรปรับปรุง", "พอใช้", "ดี", "ดีมาก", "ยอดเยี่ยม"];

export function ReviewScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const antId = task?.antId;
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [tried, setTried] = useState(false);
  const submit = useMutation(data.submitReview);

  if (loading && !task) return <PageSkeleton />;
  if (!task || !task.antId || task.status !== "released")
    return <EmptyState goose="error" title="รีวิวงานนี้ไม่ได้" description="รีวิวได้เมื่อคุณกด “ได้รับของแล้ว” และโอนเงินให้มดแล้ว" />;
  if (task.review)
    return <EmptyState goose="success" title="รีวิวแล้ว ขอบคุณมาก" description="รีวิวของคุณช่วยให้ชุมชนมดน่าไว้ใจขึ้น" />;

  const send = async () => {
    setTried(true);
    if (!rating) return;
    const text = [tags.join(" · "), comment.trim()].filter(Boolean).join(" — ");
    if (!(await submit.mutate(task.id, rating, text)).ok) return;
    toast("ขอบคุณสำหรับรีวิว", "success");
    router.replace(`/tasks/${task.id}`);
  };

  return (
    <FlowPage
      title="รีวิวมด"
      subtitle={task.title}
      goose="success"
      intro={
        <>
          <span className="block font-bold text-ink">งานเสร็จแล้ว!</span>
          รีวิวช่วยให้มดคนอื่นเลือกงานได้มั่นใจขึ้น
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={send} loading={submit.pending}>
            ส่งรีวิว
          </Button>
        </StickyAction>
      }
    >
      {ant ? (
        <div className="flex flex-col items-center gap-2 py-2">
          <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} size="lg" verified={ant.verified} />
          <p className="text-lg font-bold">{ant.name}</p>
        </div>
      ) : null}
      <fieldset className="flex flex-col items-center gap-2">
        <legend className="sr-only">ให้คะแนน 1 ถึง 5 ดาว</legend>
        <div role="radiogroup" aria-label="คะแนน" className="flex gap-2">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} ดาว`}
              onClick={() => setRating(n)}
              className="grid size-12 place-items-center rounded-full outline-none"
            >
              <Star className={cn("size-10 transition-transform", n <= rating ? "fill-sun-400 text-sun-700" : "text-line-strong")} strokeWidth={2} aria-hidden />
            </button>
          ))}
        </div>
        <p className={cn("min-h-6 text-sm font-semibold", tried && !rating ? "text-red-700" : "text-ink-soft")} role={tried && !rating ? "alert" : undefined}>
          {rating ? LABELS[rating] : tried ? "แตะดาวเพื่อให้คะแนนก่อน" : "แตะดาวเพื่อให้คะแนน"}
        </p>
      </fieldset>
      <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="จุดเด่น">
        {TAGS.map((t) => (
          <Chip key={t} selected={tags.includes(t)} onClick={() => setTags((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))}>
            {t}
          </Chip>
        ))}
      </div>
      <Field label="เล่าเพิ่มเติม" htmlFor="review-text" optional>
        <Textarea id="review-text" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={200} placeholder="เช่น มาเร็ว ห่อดีมาก" />
      </Field>
    </FlowPage>
  );
}
