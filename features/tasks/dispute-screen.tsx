"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type DisputeReason } from "@/lib/data";
import { DISPUTE_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { PageSkeleton } from "@/components/ui/skeleton";


/** T4 เปิดข้อพิพาท — ห่าน serious, ภาษาสุภาพ ไม่มีมุก */
export function DisputeScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const [reason, setReason] = useState<DisputeReason | "">("");
  const [detail, setDetail] = useState("");
  const [photo, setPhoto] = useState("");
  const [tried, setTried] = useState(false);
  const open = useMutation(data.openDispute);

  if (loading && !task) return <PageSkeleton />;
  if (!task) return <EmptyState goose="error" title="ไม่พบงานนี้" />;
  const allowed = ["paid", "in_progress", "delivered"].includes(task.status);

  const reasonError = tried && !reason ? "เลือกเหตุผล" : undefined;
  const detailError = tried && detail.trim().length < 10 ? "อธิบายอย่างน้อย 10 ตัวอักษร" : undefined;

  const submit = async () => {
    setTried(true);
    if (!reason || detail.trim().length < 10) return;
    if (!(await open.mutate(task.id, reason, detail.trim())).ok) return;
    toast("ส่งข้อพิพาทแล้ว แอดมินจะตรวจสอบ", "success");
    router.replace(`/tasks/${task.id}`);
  };

  return (
    <FlowPage
      title="แจ้งปัญหา"
      subtitle={task.title}
      goose="serious"
      intro={
        <>
          <span className="block font-bold text-ink">เราจะช่วยตรวจสอบ</span>
          ระหว่างนี้เงินพักกลางไว้ ยังไม่ปล่อยให้มด
        </>
      }
      action={
        allowed ? (
          <StickyAction>
            <Button size="lg" className="w-full" onClick={submit} loading={open.pending}>
              ส่งข้อพิพาท
            </Button>
          </StickyAction>
        ) : undefined
      }
    >
      {!allowed ? (
        <Notice tone="warn" title="เปิดข้อพิพาทไม่ได้ในสถานะนี้">
          เปิดได้หลังจ่ายเงินแล้วและก่อนกด “ได้รับของแล้ว” ถ้าต้องการความช่วยเหลือ ใช้ปุ่ม SOS หรือรายงาน
        </Notice>
      ) : (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base font-bold">เกิดอะไรขึ้น</legend>
            <RadioGroup value={reason} onValueChange={(v) => setReason(v as DisputeReason)} aria-invalid={Boolean(reasonError)}>
              {DISPUTE_REASONS.map((r) => (
                <RadioRow key={r.key} id={`dr-${r.key}`} value={r.key} title={r.label} description={r.hint} />
              ))}
            </RadioGroup>
            {reasonError ? (
              <p role="alert" className="text-sm font-medium text-red-700">
                {reasonError}
              </p>
            ) : null}
          </fieldset>
          <Field label="รายละเอียด" htmlFor="dispute-detail" error={detailError} hint="ระบุเวลา สิ่งที่ได้รับ และสิ่งที่ควรได้รับ">
            <Textarea id="dispute-detail" value={detail} onChange={(e) => setDetail(e.target.value)} aria-invalid={Boolean(detailError)} maxLength={500} />
          </Field>
          <PhotoInput id="dispute-photo" label="แนบรูปหลักฐาน" optional value={photo} onChange={setPhoto} />
          <Notice tone="info">แอดมินจะดูประวัติแชท รูปส่งมอบ และไทม์ไลน์ของงานนี้ประกอบการตัดสิน</Notice>
        </>
      )}
    </FlowPage>
  );
}
