"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Wallet } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht } from "@/lib/format";
import { taskKindLabel } from "@/lib/services";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DemoBanner } from "@/components/ui/demo-banner";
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
          description={task.status === "open" ? "เมื่อมีมดกดรับงาน คุณจะได้รับแจ้งให้ชำระเงิน (พักกลาง)" : undefined}
          action={
            <Button asChild>
              <Link href={`/tasks/${task.id}`}>ติดตามงาน</Link>
            </Button>
          }
        />
      </>
    );

  const submit = async () => {
    if (!(await pay.mutate(task.id)).ok) return;
    toast("ชำระเงิน (DEMO) แล้ว เงินพักกลางไว้", "success");
    router.replace(`/tasks/${task.id}`);
  };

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
            ชำระเงิน (DEMO) · {baht(task.total)}
          </Button>
        </StickyAction>
      }
    >
      <DemoBanner />
      {ant ? (
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} verified={ant.verified} size="sm" />
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-semibold text-ink">{ant.name} รับงานนี้แล้ว</span>
            ชำระแล้วมดจะเริ่มงานทันที
          </p>
          <RatingStars value={ant.rating} />
        </Card>
      ) : null}
      <Receipt task={task} />

      <section aria-labelledby="pay-method" className="flex flex-col gap-3">
        <h2 id="pay-method" className="text-lg font-bold">
          วิธีชำระ
        </h2>
        <RadioGroup defaultValue="demo" aria-labelledby="pay-method">
          <RadioRow id="pm-demo" value="demo" title="กระเป๋า DEMO" description="จำลองการชำระ ไม่ตัดเงินจริง" trailing={<Wallet className="size-5" aria-hidden />} />
        </RadioGroup>
        <p className="text-sm text-ink-muted">ช่องทางทดสอบของผู้ให้บริการชำระเงิน (test mode) จะเพิ่มในเฟส 7</p>
      </section>

      <Notice tone="info" title="เงินพักกลางจนกว่าคุณจะได้ของ">
        <span className="flex items-start gap-1">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          มดได้เงินเมื่อคุณกด “ได้รับของแล้ว” เท่านั้น (ไม่ต้องใช้รหัส)
        </span>
      </Notice>
    </FlowPage>
  );
}
