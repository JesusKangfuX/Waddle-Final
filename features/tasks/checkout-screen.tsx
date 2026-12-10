"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, Wallet } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FlowPage } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { Avatar } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/task-bits";
import { Receipt } from "@/components/ui/task-blocks";

/** F5 สรุปยอด + ชำระ DEMO — ใช้ร่วมทุกบริการ (งานสถานะ "รอจ่าย") */
export function CheckoutScreen() {
  const router = useRouter();
  const id = useSearchParams().get("task") ?? "";
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const pay = useMutation(data.payTask);
  const { data: credit } = useQuery("credit", () => data.getCredit());
  const [picked, setPicked] = useState<"credit" | "demo" | null>(null);
  const antId = task?.antId;
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));

  if (loading && !task) return <PageSkeleton />;
  if (!task)
    return (
      <>
        <TopBar title="ชำระเงิน" />
        <EmptyState goose="error" title="ไม่พบรายการที่ต้องชำระ" action={<Button asChild><Link href="/tasks?tab=mine">ไปที่งานของฉัน</Link></Button>} />
      </>
    );
  if (task.status !== "awaiting_payment")
    return (
      <>
        <TopBar title="ชำระเงิน" />
        <EmptyState
          goose={task.status === "open" ? "waiting" : "success"}
          title={task.status === "open" ? "ยังไม่ต้องจ่าย — รอมีคนรับงานก่อน" : "รายการนี้ไม่ต้องชำระแล้ว"}
          description={task.status === "open" ? "เมื่อมีคนกดรับงาน คุณจะได้รับแจ้งให้ชำระเงิน (ระบบถือเงินไว้)" : undefined}
          action={
            <Button asChild>
              <Link href={`/tasks/${task.id}`}>ติดตามงาน</Link>
            </Button>
          }
        />
      </>
    );

  const enough = credit !== undefined && credit >= task.total;
  // เงินในกระเป๋า Waddle พอ → ใช้กระเป๋าเป็นค่าเริ่มต้น (ตัดยอดจริงในกระเป๋า DEMO) · ไม่พอ → จำลองชำระเหมือนเดิม
  const method = picked ?? (enough ? "credit" : "demo");
  const submit = async () => {
    if (!(await pay.mutate(task.id, method)).ok) return;
    toast(method === "credit" ? `ชำระ ${baht(task.total)} จากกระเป๋า Waddle แล้ว ระบบถือเงินไว้` : "ชำระเงิน (DEMO) แล้ว ระบบถือเงินไว้", "success");
    router.replace(`/tasks/${task.id}`);
  };

  const freelance = task.kind === "freelance";
  const milestones = task.freelance?.milestones;

  return (
    <FlowPage
      title="สรุปยอด"
      subtitle={taskKindLabel(task)}
      goose="payment"
      intro={
        <>
          <span className="block font-bold text-ink">ตรวจยอดแล้วกดชำระ</span>
          DEMO ไม่มีการตัดเงินจริง
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={pay.pending}>
            {method === "credit" ? `จ่ายจากกระเป๋า Waddle · ${baht(task.total)}` : `ชำระแบบจำลอง (DEMO) · ${baht(task.total)}`}
          </Button>
        </StickyAction>
      }
    >
      {ant ? (
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} verified={ant.verified} size="sm" />
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-semibold text-ink">{freelance ? `${ant.name} ตกลงรับงานนี้แล้ว` : `${ant.name} รับงานนี้แล้ว`}</span>
            {freelance ? "ชำระเงินให้ระบบถือไว้ แล้วฟรีแลนซ์เริ่มงานได้ทันที" : "ชำระแล้วคนรับงานจะเริ่มงานทันที"}
          </p>
          <RatingStars value={ant.rating} />
        </Card>
      ) : null}
      <Receipt task={task} />

      <section aria-labelledby="pay-method" className="flex flex-col gap-3">
        <h2 id="pay-method" className="text-lg font-bold">
          วิธีชำระ
        </h2>
        <RadioGroup value={method} onValueChange={(v) => setPicked(v === "credit" ? "credit" : "demo")} aria-labelledby="pay-method">
          {enough ? (
            <RadioRow id="pm-credit" value="credit" title="กระเป๋า Waddle" description={`คงเหลือ ${baht(credit ?? 0)} · ตัดจากยอดในกระเป๋า`} trailing={<Wallet className="size-5" aria-hidden />} />
          ) : null}
          <RadioRow id="pm-demo" value="demo" title="กระเป๋า DEMO" description="จำลองการชำระ ไม่ตัดเงินจริง" trailing={<Wallet className="size-5" aria-hidden />} />
        </RadioGroup>
        <p className="text-sm text-ink-muted">{enough ? "เติมเงินเพิ่มได้ที่หน้าแรก" : "ยอดในกระเป๋า Waddle ไม่พอ · เติมเงินได้ที่หน้าแรก"}</p>
      </section>

      <Notice tone="info" title={freelance ? "ระบบถือเงินไว้จนกว่าคุณจะอนุมัติงาน" : "ระบบถือเงินไว้จนกว่าคุณจะได้ของ"}>
        <span className="flex items-start gap-1">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {freelance
            ? milestones
              ? `แบ่งโอน ${milestones.length} งวด: จ่ายครั้งเดียวตอนนี้ ระบบโอนให้ฟรีแลนซ์ทีละงวดเมื่อคุณกด “อนุมัติงาน” ของงวดนั้น (งวดแรก ${baht(milestones[0].amount)}) · งานไม่ตรงที่ตกลง แจ้งปัญหาได้ก่อนอนุมัติ`
              : "ฟรีแลนซ์ได้เงินเมื่อคุณกด “อนุมัติงาน” เท่านั้น · ขอแก้ได้ไม่จำกัด งานไม่ตรงที่ตกลงแจ้งปัญหาได้"
            : "คนรับงานได้เงินเมื่อคุณกด “ได้รับของแล้ว” เท่านั้น (ไม่ต้องใช้รหัส)"}
        </span>
      </Notice>
    </FlowPage>
  );
}
