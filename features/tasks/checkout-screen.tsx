"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Check, Percent, ShieldCheck, Truck } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { baht, shortDate } from "@/lib/format";
import { couponValue } from "@/lib/rewards";
import { cn } from "@/lib/utils";
import { taskKindLabel } from "@/lib/services";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FlowPage } from "@/components/ui/flow-page";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Notice } from "@/components/ui/notice";
import { PayMethods, type PayMethod } from "@/components/ui/pay-methods";
import { PageSkeleton } from "@/components/ui/skeleton";
import { TopBar } from "@/components/ui/top-bar";
import { Avatar } from "@/components/ui/avatar";
import { RatingStars } from "@/components/ui/task-bits";
import { Receipt } from "@/components/ui/task-blocks";
import { TopUpSheet } from "@/features/home/wallet-card";

/** F5 สรุปยอด + ชำระ DEMO — ใช้ร่วมทุกบริการ (งานสถานะ "รอจ่าย") */
export function CheckoutScreen() {
  const router = useRouter();
  const id = useSearchParams().get("task") ?? "";
  const { data: task, loading } = useQuery(`task:${id}`, () => data.getTask(id));
  const pay = useMutation(data.payTask);
  const { data: credit } = useQuery("credit", () => data.getCredit());
  const { data: coupons } = useQuery("my-coupons", () => data.listMyCoupons());
  const [couponId, setCouponId] = useState<string | null>(null);
  const [picked, setPicked] = useState<PayMethod | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const antId = task?.antId;
  const { data: ant } = useQuery(antId ? `user:${antId}` : null, () => data.getUser(antId ?? ""));

  if (loading && !task) return <PageSkeleton />;
  if (!task)
    return (
      <>
        <TopBar title="ชำระเงิน" />
        <EmptyState
          goose="error"
          title="ไม่พบรายการที่ต้องชำระ"
          action={
            <Button asChild>
              <Link href="/tasks?tab=mine">ไปที่งานของฉัน</Link>
            </Button>
          }
        />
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

  const usable = (coupons ?? []).map((c) => ({ c, off: couponValue(c, task) })).filter((x) => x.off > 0);
  const chosen = usable.find((x) => x.c.id === couponId) ?? null;
  // นัดรับเองกับผู้ขาย/ร้านนักศึกษา: คนที่ "รับงาน" คือผู้ขายเอง ไม่ใช่คนหิ้ว
  const selfPickup = task.dropoff.label.startsWith("รับเองที่");
  const payable = task.total - (chosen?.off ?? 0);
  const enough = credit !== undefined && credit >= payable;
  // ยอดที่ขาด ปัดขึ้นเป็นหลัก ฿10 (เติมขั้นต่ำตามที่ระบบรับ)
  const shortfall = Math.max(20, Math.ceil((payable - (credit ?? 0)) / 10) * 10);
  // เงินในกระเป๋า Waddle พอ → ใช้กระเป๋าเป็นค่าเริ่มต้น (ตัดยอดจริงในกระเป๋า DEMO) · ไม่พอ → จำลองชำระเหมือนเดิม
  const pref = typeof window === "undefined" ? null : window.localStorage.getItem("waddle-pay-pref");
  const prefOk = pref === "promptpay" || pref === "card" || (pref === "credit" && enough) ? pref : null;
  const method = picked ?? prefOk ?? (enough ? "credit" : "promptpay");
  const submit = async () => {
    if (!(await pay.mutate(task.id, method === "credit" ? "credit" : "demo", chosen?.c.id)).ok) return;
    toast(method === "credit" ? `ชำระ ${baht(payable)} จากกระเป๋า Waddle แล้ว ระบบถือเงินไว้` : "ชำระเงิน (DEMO) แล้ว ระบบถือเงินไว้", "success");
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
        </>
      }
      action={
        <StickyAction>
          <Button size="lg" className="w-full" onClick={submit} loading={pay.pending}>
            ชำระเงิน (DEMO) · {baht(payable)}
          </Button>
        </StickyAction>
      }
    >
      {ant ? (
        <Card className="flex items-center gap-3 p-4">
          <Avatar name={ant.name} tone={ant.tone} src={ant.avatar} verified={ant.verified} size="sm" />
          <p className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-semibold text-ink">{freelance ? `${ant.name} ตกลงรับงานนี้แล้ว` : selfPickup ? `${ant.name} (ผู้ขาย) รับออเดอร์แล้ว` : `${ant.name} รับงานนี้แล้ว`}</span>
            {freelance ? "เงินพักที่ระบบกลาง ฟรีแลนซ์ได้เงินเมื่อคุณตรวจงานและกดอนุมัติเท่านั้น" : selfPickup ? "ชำระแล้วผู้ขายจะทักนัดเวลารับในแชท" : "ชำระแล้วคนรับงานจะเริ่มงานทันที"}
          </p>
          <RatingStars value={ant.rating} />
        </Card>
      ) : null}
      <Receipt task={task} />

      {usable.length ? (
        <section aria-labelledby="pay-coupon" className="flex flex-col gap-2">
          <h2 id="pay-coupon" className="text-lg font-bold">
            คูปองส่วนลด
          </h2>
          <ul role="radiogroup" aria-label="เลือกคูปอง" className="flex flex-col gap-2">
            {usable.map(({ c, off }) => {
              const on = chosen?.c.id === c.id;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setCouponId(on ? null : c.id)}
                    className={cn(
                      "press flex w-full items-center gap-3 rounded-2xl border-2 bg-white p-3 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                      on ? "border-orange-500 bg-orange-50" : "border-transparent shadow-soft",
                    )}
                  >
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", c.kind === "freeship" ? "bg-grass-100 text-grass-700" : "bg-orange-100 text-orange-700")}>
                      {c.kind === "freeship" ? <Truck className="size-5" aria-hidden /> : <Percent className="size-5" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{c.label}</span>
                      <span className="block text-xs text-ink-muted">{`ลดจริง ${baht(off)} · หมดอายุ ${shortDate(c.expiresAt)}`}</span>
                    </span>
                    {on ? <Check className="size-5 text-orange-700" aria-label="เลือกอยู่" /> : null}
                  </button>
                </li>
              );
            })}
          </ul>
          {chosen ? <p className="text-sm text-ink-soft">{`ยอดชำระ ${baht(payable)} (ลดจาก ${baht(task.total)}) · คนรับงานยังได้รับเต็มจำนวน`}</p> : null}
        </section>
      ) : null}

      <section aria-labelledby="pay-method" className="flex flex-col gap-3">
        <h2 id="pay-method" className="text-lg font-bold">
          วิธีชำระ
        </h2>
        <PayMethods value={method} onChange={setPicked} credit={credit} need={payable} />
        {!enough && credit !== undefined ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-orange-50 p-3">
            <p className="text-sm text-ink-soft">ยอดในกระเป๋า Waddle ไม่พอ · เติมเงินตรงนี้ได้เลย ไม่ต้องออกจากหน้าชำระเงิน</p>
            <Button variant="secondary" size="sm" onClick={() => setTopUpOpen(true)}>
              {`เติมเงิน ${baht(shortfall)}`}
            </Button>
            <TopUpSheet key={shortfall} open={topUpOpen} onOpenChange={setTopUpOpen} suggest={shortfall} onDone={() => setPicked("credit")} />
          </div>
        ) : null}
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
