"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { data, useMutation, useQuery, type DisputeReason, type Task } from "@/lib/data";
import { DISPUTE_REASONS } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Textarea } from "@/components/ui/field";
import { FlowPage } from "@/components/ui/flow-page";
import { revealFirstError } from "@/components/ui/form-feedback";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PhotoInput } from "@/components/ui/photo-input";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { PageSkeleton } from "@/components/ui/skeleton";

type Reason = { key: DisputeReason; label: string; hint: string };

/**
 * เหตุผลสำหรับงานจ้างฟรีแลนซ์ (ส่งงาน/นัดเจอ ไม่ใช่ส่งของ)
 * ระบบยังมีรหัสเหตุผลชุดเดียว จึงใช้รหัสเดิมแต่ตั้งชื่อให้ตรงกับงานฟรีแลนซ์ และใส่ชื่อเหตุผลนำหน้ารายละเอียดให้แอดมินเห็น
 */
function freelanceReasons(task: Task): Reason[] {
  const onsite = task.freelance?.mode === "onsite";
  return [
    { key: "wrong_item", label: "งานไม่ตรงที่ตกลง", hint: "ไม่ตรงบรีฟหรือใบเสนอราคา ได้ไม่ครบตามที่ตกลง หรือแก้แล้วยังไม่ตรง" },
    onsite
      ? { key: "not_received", label: "ฟรีแลนซ์ไม่มาตามนัด", hint: "ไม่มาตามวันเวลาที่นัด และไม่แจ้งล่วงหน้า" }
      : { key: "not_received", label: "ไม่ส่งงานตามเวลา", hint: "เลยกำหนดส่งแล้วยังไม่ได้งาน หรือติดต่อไม่ได้" },
    onsite
      ? { key: "damaged", label: "ไม่ส่งไฟล์งานตามเวลา", hint: "ทำงานตามนัดแล้ว แต่ยังไม่ได้ไฟล์/ผลงานตามที่ตกลง" }
      : { key: "damaged", label: "ไฟล์/ลิงก์งานเปิดไม่ได้", hint: "ลิงก์เสีย ไฟล์เสีย หรือไม่ได้เปิดสิทธิ์ให้ดู" },
    { key: "behavior", label: "พฤติกรรมไม่เหมาะสม", hint: "ไม่สุภาพ กดดัน ขอข้อมูลส่วนตัว หรือขอโอนเงินนอกแอป" },
    { key: "other", label: "อื่น ๆ", hint: "อธิบายในช่องด้านล่าง" },
  ];
}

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
  const freelance = task.kind === "freelance";
  const reasons = freelance ? freelanceReasons(task) : DISPUTE_REASONS;

  const reasonError = tried && !reason ? "เลือกเหตุผล" : undefined;
  const detailError = tried && detail.trim().length < 10 ? "อธิบายอย่างน้อย 10 ตัวอักษร" : undefined;

  const submit = async () => {
    setTried(true);
    if (!reason || detail.trim().length < 10) return revealFirstError();
    // งานฟรีแลนซ์: นำหน้าด้วยชื่อเหตุผลที่ผู้จ้างเห็น (รหัสเหตุผลในระบบยังเป็นชุดของงานส่งของ)
    const label = freelance ? reasons.find((r) => r.key === reason)?.label : undefined;
    const text = label ? `${label}: ${detail.trim()}` : detail.trim();
    if (!(await open.mutate(task.id, reason, text, photo ? [photo] : [])).ok) return;
    toast("ส่งเรื่องแล้ว แอดมินจะตรวจสอบ", "success");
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
          ระหว่างนี้ระบบถือเงินไว้ ยังไม่โอนให้{freelance ? "ฟรีแลนซ์" : "คนรับงาน"}
        </>
      }
      action={
        allowed ? (
          <StickyAction>
            <Button size="lg" className="w-full" onClick={submit} loading={open.pending}>
              ส่งเรื่อง
            </Button>
          </StickyAction>
        ) : undefined
      }
    >
      {!allowed ? (
        <Notice tone="warn" title="แจ้งปัญหาไม่ได้ในสถานะนี้">
          {freelance
            ? "เปิดได้หลังจ่ายเงินแล้วและก่อนกด “อนุมัติงาน” ถ้าต้องการความช่วยเหลือ ใช้ปุ่ม SOS หรือรายงาน"
            : "เปิดได้หลังจ่ายเงินแล้วและก่อนกด “ได้รับของแล้ว” ถ้าต้องการความช่วยเหลือ ใช้ปุ่ม SOS หรือรายงาน"}
        </Notice>
      ) : (
        <>
          {freelance ? (
            <Notice tone="info" title="ลองคุยในแชทก่อนได้">
              หลายเรื่องจบได้ด้วยการคุยกัน เช่น ขอแก้งานหรือเลื่อนนัด · ถ้าตกลงกันไม่ได้ ส่งเรื่องให้ทีมช่วยตัดสิน
            </Notice>
          ) : null}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base font-bold">เกิดอะไรขึ้น</legend>
            <RadioGroup value={reason} onValueChange={(v) => setReason(v as DisputeReason)} aria-invalid={Boolean(reasonError)}>
              {reasons.map((r) => (
                <RadioRow key={r.key} id={`dr-${r.key}`} value={r.key} title={r.label} description={r.hint} />
              ))}
            </RadioGroup>
            {reasonError ? (
              <p role="alert" className="text-sm font-medium text-red-700">
                {reasonError}
              </p>
            ) : null}
          </fieldset>
          <Field
            label="รายละเอียด"
            htmlFor="dispute-detail"
            error={detailError}
            hint={freelance ? "ตกลงกันไว้ว่าอะไร ได้งานแบบไหน และอยากให้แก้อย่างไร (บอกวันเวลาด้วย)" : "ระบุเวลา สิ่งที่ได้รับ และสิ่งที่ควรได้รับ"}
          >
            <Textarea id="dispute-detail" value={detail} onChange={(e) => setDetail(e.target.value)} aria-invalid={Boolean(detailError)} maxLength={500} />
          </Field>
          <PhotoInput id="dispute-photo" label={freelance ? "แนบรูปหน้าจอ/หลักฐาน" : "แนบรูปหลักฐาน"} optional value={photo} onChange={setPhoto} />
          <Notice tone="info">
            {freelance
              ? "แอดมินจะดูแชท ใบเสนอราคา งานที่ส่ง และไทม์ไลน์ของงานนี้ประกอบการตัดสิน"
              : "แอดมินจะดูประวัติแชท รูปส่งมอบ และไทม์ไลน์ของงานนี้ประกอบการตัดสิน"}
          </Notice>
        </>
      )}
    </FlowPage>
  );
}
