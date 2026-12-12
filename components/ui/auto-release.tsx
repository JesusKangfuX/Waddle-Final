"use client";

import { Clock3, FlaskConical } from "lucide-react";
import { data, useMutation, type Task } from "@/lib/data";
import { autoReleaseHours, autoReleaseLeft } from "@/lib/status";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { demoBots } from "@/lib/demo-scope";

/**
 * โอนอัตโนมัติ (D-101 · แทนรหัส 4 หลัก) — หลังส่งของ/ส่งงานแล้ว ถ้าอีกฝ่ายไม่ยืนยันหรือแจ้งปัญหาภายในเวลา ระบบโอนเงินให้เอง
 * viewer = client (คนฝาก/ผู้จ้าง: เตือนว่าจะโอนเอง) · runner (คนรับงาน/ฟรีแลนซ์: บอกว่าเงินไม่ค้าง)
 */
export function AutoReleaseNote({ task, viewer }: { task: Task; viewer: "client" | "runner" }) {
  const demo = useMutation(data.demoAutoRelease);
  if (task.status !== "delivered" || !task.autoReleaseAt) return null;
  const freelance = task.kind === "freelance";
  const left = autoReleaseLeft(task.autoReleaseAt);
  const hours = autoReleaseHours(task.kind);
  const span = hours >= 24 ? `${hours / 24} วัน` : `${hours} ชม.`;
  // เงินเข้าคนรับงาน → คนรับงานต้องเป็นบอท · ฝั่งคนรับงานกดเองได้เฉพาะเมื่อคนฝากก็เป็นบอท (D-130)
  const showDemo = viewer === "client" ? demoBots(task.antId) : demoBots(task.antId, task.requesterId);
  return (
    <div className="flex flex-col gap-2">
      <p className="flex items-start gap-2 rounded-xl bg-cream px-3 py-2 text-sm text-ink-soft">
        <Clock3 className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />
        <span>
          {viewer === "client"
            ? `ถ้าไม่${freelance ? "อนุมัติ ขอแก้" : "กดได้รับของ"}หรือแจ้งปัญหาภายใน ${span} ระบบจะโอนเงินให้${freelance ? "ฟรีแลนซ์" : "คนรับงาน"}อัตโนมัติ (${left})`
            : `ถ้า${freelance ? "ผู้จ้าง" : "คนฝาก"}ไม่ตอบภายใน ${span} ระบบโอนเงินให้คุณอัตโนมัติ (${left}) · ถ้าแจ้งปัญหา ระบบถือเงินไว้จนตัดสิน`}
        </span>
      </p>
      {showDemo ? (
      <Button
        size="sm"
        variant="secondary"
        className="border-dashed"
        loading={demo.pending}
        onClick={async () => {
          if ((await demo.mutate(task.id)).ok) toast("เลยเวลาแล้ว ระบบโอนเงินอัตโนมัติ (DEMO)", "info");
        }}
      >
        <FlaskConical aria-hidden /> DEMO: เลยเวลา → ระบบโอนอัตโนมัติ
      </Button>
      ) : null}
    </div>
  );
}
