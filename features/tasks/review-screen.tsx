"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { data, useMutation, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Avatar } from "@/components/ui/avatar";
import { StarGlyph } from "@/components/ui/task-art";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";
import { dataSourceMode } from "@/lib/supabase/env";

/** จุดเด่นที่กดเลือกได้ — งานในมอ (ส่งของ) กับงานฟรีแลนซ์ (ส่งงาน) วัดกันคนละเรื่อง */
const TAGS = {
  errand: ["ตรงเวลา", "ของครบ", "สุภาพ", "สื่อสารดี", "แพ็กดี"],
  // งานปริ้นไม่มีการแพ็กของ → วัดความถูกต้องของงานพิมพ์แทน (D-125)
  print: ["ตรงเวลา", "ปริ้นถูกต้อง", "งานพิมพ์ชัด", "สุภาพ", "สื่อสารดี"],
  freelance: ["ตรงบรีฟ", "คุณภาพงาน", "ส่งตรงเวลา", "สื่อสารดี", "แก้งานไว"],
};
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
  const submitStore = useMutation(data.submitStoreReview);
  const freelance = task?.kind === "freelance";
  // ออเดอร์ร้านที่คนรับงานคนอื่นไปรับให้ → รีวิวร้านแยกจากคนรับงาน (ร้านส่งเองไม่ต้องแยก)
  const storeId = task?.storeId;
  const { data: allStores } = useQuery(storeId ? "stores:all" : null, () => data.listStores("all"));
  // ออเดอร์หลายร้าน: ให้คะแนนได้ทีละร้าน (ร้านไหนรีวิวแล้วไม่ต้องรีวิวซ้ำ)
  const reviewedStoreIds = new Set([...(task?.storeReviews ?? []).map((r) => r.toId), ...(task?.storeReview ? [task.storeReview.toId] : [])]);
  const storeIds = [...new Set([storeId, ...(task?.items.map((i) => i.storeId) ?? [])].filter((x): x is string => Boolean(x)))];
  const rateStores = dataSourceMode() === "mock" && task?.antId ? (allStores ?? []).filter((s) => storeIds.includes(s.id) && s.ownerId !== task.antId && !reviewedStoreIds.has(s.id)) : [];
  const rateStore = rateStores.length > 0;
  const [storeRatings, setStoreRatings] = useState<Record<string, number>>({});
  const [storeComments, setStoreComments] = useState<Record<string, string>>({});
  const storeOnly = Boolean(task?.review && rateStore);

  if (loading && !task) return <PageSkeleton />;
  // หน้ารีวิวไม่มีเมนูล่าง → ทุกสถานะต้องมีทางกลับ
  const back = (
    <Button asChild>
      <Link href={task ? `/tasks/${task.id}` : "/tasks"}>{task ? "กลับไปหน้างาน" : "กลับไปงานของฉัน"}</Link>
    </Button>
  );
  if (!task || !task.antId || task.status !== "released")
    return (
      <>
        <TopBar title="รีวิว" backHref={task ? `/tasks/${task.id}` : "/tasks"} />
        <EmptyState goose="error" title="รีวิวงานนี้ไม่ได้" description={freelance ? "รีวิวได้หลังคุณกด “อนุมัติงาน” และโอนเงินให้ฟรีแลนซ์ครบแล้ว" : "รีวิวได้เมื่อคุณกด “ได้รับของแล้ว” และโอนเงินให้คนรับงานแล้ว"} action={back} />
      </>
    );
  if (task.review && !storeOnly)
    return (
      <>
        <TopBar title="รีวิว" backHref={`/tasks/${task.id}`} />
        <EmptyState goose="success" title="รีวิวแล้ว ขอบคุณมาก" description={freelance ? "รีวิวของคุณขึ้นบนหน้าบริการของฟรีแลนซ์แล้ว ช่วยให้คนอื่นเลือกได้มั่นใจขึ้น" : "รีวิวของคุณช่วยให้คนอื่นมั่นใจเวลาฝากงาน"} action={back} />
      </>
    );

  const send = async () => {
    setTried(true);
    if (storeOnly) {
      if (!rateStores.some((s) => storeRatings[s.id])) return revealFirstError();
    } else {
      if (!rating) return revealFirstError();
      const text = [tags.join(" · "), comment.trim()].filter(Boolean).join(" — ");
      if (!(await submit.mutate(task.id, rating, text)).ok) return;
    }
    // คะแนนร้านไม่บังคับ (ตอนรีวิวคนรับงานพร้อมกัน)
    for (const st of rateStores) {
      const r = storeRatings[st.id];
      if (r && !(await submitStore.mutate(task.id, r, (storeComments[st.id] ?? "").trim(), st.id)).ok) return;
    }
    toast("ขอบคุณสำหรับรีวิว", "success");
    router.replace(`/tasks/${task.id}`);
  };

  return (
    <FlowPage
      title={storeOnly ? "รีวิวร้าน" : freelance ? "รีวิวฟรีแลนซ์" : "รีวิวคนรับงาน"}
      subtitle={task.title}
      goose="success"
      intro={
        <>
          <span className="block font-bold text-ink">งานเสร็จแล้ว!</span>
          {freelance ? "รีวิวขึ้นบนหน้าบริการ ช่วยให้คนอื่นเลือกฟรีแลนซ์ได้มั่นใจขึ้น" : "รีวิวของคุณช่วยให้คนอื่นมั่นใจเวลาฝากงาน และคนรับงานที่ตั้งใจได้รับงานมากขึ้น"}
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={send} loading={submit.pending || submitStore.pending}>
            ส่งรีวิว
          </Button>
          <Button asChild variant="ghost" className="mt-1 w-full">
            <Link href={`/tasks/${task.id}`}>ไว้ทีหลัง</Link>
          </Button>
        </StickyAction>
      }
    >
      {storeOnly ? null : (
        <>
          {ant ? (
            <div className="flex flex-col items-center gap-2 py-2">
              <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} size="lg" verified={ant.verified} />
              <p className="text-lg font-bold">{ant.name}</p>
            </div>
          ) : null}
          <fieldset className="flex flex-col items-center gap-2">
            <legend className="sr-only">ให้คะแนน 1 ถึง 5 ดาว</legend>
            <div role="radiogroup" aria-label="คะแนน" aria-invalid={tried && !rating} className="flex gap-2">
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
                  <StarGlyph on={n <= rating} className="text-[34px] transition-all" />
                </button>
              ))}
            </div>
            <p className={cn("min-h-6 text-sm font-semibold", tried && !rating ? "text-red-700" : "text-ink-soft")} role={tried && !rating ? "alert" : undefined}>
              {rating ? LABELS[rating] : tried ? "แตะดาวเพื่อให้คะแนนก่อน" : "แตะดาวเพื่อให้คะแนน"}
            </p>
          </fieldset>
          <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="จุดเด่น">
            {TAGS[freelance ? "freelance" : task.print ? "print" : "errand"].map((t) => (
              <Chip key={t} selected={tags.includes(t)} onClick={() => setTags((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]))}>
                {t}
              </Chip>
            ))}
          </div>
          <Field label="เล่าเพิ่มเติม" htmlFor="review-text" optional>
            <Textarea id="review-text" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={200} placeholder={freelance ? "เช่น งานตรงบรีฟ แก้ไว คุยง่าย" : "เช่น มาเร็ว ห่อดีมาก"} />
          </Field>
        </>
      )}
      {rateStores.map((store, idx) => {
        const storeRating = storeRatings[store.id] ?? 0;
        return (
          <section key={store.id} aria-labelledby={`store-review-${store.id}`} className={cn("flex flex-col items-center gap-2", (!storeOnly || idx > 0) && "mt-2 border-t border-line pt-5")}>
            <h2 id={`store-review-${store.id}`} className="text-base font-bold text-ink">
              {`ให้คะแนนร้าน ${store.name}`}
            </h2>
            <p className="text-center text-sm text-ink-muted">
              {storeOnly ? "คะแนนร้านแยกจากคนรับงาน — รสชาติ ความครบ และแพ็กเกจของร้าน" : "ไม่บังคับ · คะแนนร้านแยกจากคนรับงาน — รสชาติ ความครบ และแพ็กเกจของร้าน"}
            </p>
            <div role="radiogroup" aria-label={`คะแนนร้าน ${store.name}`} aria-invalid={storeOnly && tried && !rateStores.some((s) => storeRatings[s.id])} className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={storeRating === n}
                  aria-label={`ร้าน ${n} ดาว`}
                  onClick={() => setStoreRatings((p) => ({ ...p, [store.id]: n }))}
                  className="grid size-11 place-items-center rounded-full outline-none"
                >
                  <StarGlyph on={n <= storeRating} className="text-[28px] transition-all" />
                </button>
              ))}
            </div>
            <p className="min-h-5 text-sm font-semibold text-ink-soft">{storeRating ? LABELS[storeRating] : ""}</p>
            <Field label={`รีวิวร้าน ${store.name}`} htmlFor={`store-review-text-${store.id}`} optional className="w-full">
              <Textarea
                id={`store-review-text-${store.id}`}
                value={storeComments[store.id] ?? ""}
                onChange={(e) => setStoreComments((p) => ({ ...p, [store.id]: e.target.value }))}
                maxLength={200}
                placeholder="เช่น อร่อย ให้เยอะ แพ็กดี"
              />
            </Field>
          </section>
        );
      })}
    </FlowPage>
  );
}
