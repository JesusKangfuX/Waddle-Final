"use client";

import Link from "next/link";
import { Clock3, MessageCircle } from "lucide-react";
import type { Offer, UserSummary } from "@/lib/data";
import { baht, timeAgo } from "@/lib/format";
import { stageFor } from "@/components/goose/evolution";
import { Goose } from "@/components/goose/goose";
import { Badge } from "@/components/ui/badge";
import { StarGlyph } from "@/components/ui/task-art";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ratingLabel } from "@/lib/rating";

const STATUS_TEXT: Record<Offer["status"], { label: string; tone: "grass" | "neutral" | "red" } | null> = {
  active: null,
  accepted: { label: "ยอมรับแล้ว", tone: "grass" },
  superseded: { label: "มีข้อเสนอใหม่แทน", tone: "neutral" },
  declined: { label: "ถูกปฏิเสธ", tone: "red" },
  closed: { label: "ปิดแล้ว", tone: "neutral" },
  withdrawn: { label: "ผู้ให้ยืมถอนตัวแล้ว", tone: "red" },
};

/**
 * การ์ดข้อเสนอราคา — หัวใจของ flow: ราคาที่ตกลงต้องอยู่ในการ์ดนี้ ไม่ใช่ข้อความแชท
 * (ระบบจึงถือเงินไว้ คืนเงิน และตัดสินข้อพิพาทได้)
 * ข้อเสนอมีเฉพาะประกาศ "ขอยืมของ" (D-025) → อีกฝ่ายคือ "ผู้ให้ยืม" ราคาคือ "ค่ายืม"
 */
export function OfferCard({
  offer,
  ant,
  mode,
  onAccept,
  onDecline,
  chatHref,
  best,
  className,
}: {
  offer: Offer;
  ant?: UserSummary;
  /** requester = คนฝากเห็น (กดยอมรับได้) · ant = คนรับงานเจ้าของข้อเสนอ · plain = แสดงอย่างเดียว */
  mode: "requester" | "ant" | "plain";
  onAccept?: () => void;
  onDecline?: () => void;
  chatHref?: string;
  best?: boolean;
  className?: string;
}) {
  const status = STATUS_TEXT[offer.status];
  const inactive = offer.status !== "active" && offer.status !== "accepted";
  const goose = ant ? stageFor("ant", ant.antJobsDone).stage : null;
  return (
    <div
      data-offer={offer.id}
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-white p-4",
        offer.status === "accepted" ? "border-grass-500" : best && offer.status === "active" ? "border-orange-500" : "border-line",
        inactive && "opacity-60",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-14 shrink-0 place-items-end overflow-hidden rounded-2xl bg-cream">
          {goose ? <Goose state="idle" look={goose.look} size={56} decorative allowMany className="translate-y-1" /> : null}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold">
            <span className="truncate">{ant?.name ?? "ผู้ให้ยืม"}</span>
            {best && offer.status === "active" ? (
              <Badge tone="orange" size="sm">
                ถูกสุด
              </Badge>
            ) : null}
          </p>
          <p className="flex items-center gap-1 text-xs text-ink-muted">
            <StarGlyph className="text-[12px]" />
            {ant ? `${ratingLabel(ant.rating)} · งานสำเร็จ ${ant.antJobsDone}\u00a0งาน` : "—"}
          </p>
          {goose ? (
            <p className="mt-0.5 truncate text-[11px] font-medium text-orange-700">
              Lv.{goose.level} {goose.name}
            </p>
          ) : null}
        </div>
        <div className="text-right">
          <p className="text-xs text-ink-muted">ค่ายืม</p>
          <p className={cn("text-2xl font-bold leading-none tracking-tight", inactive && "line-through")}>{baht(offer.price)}</p>
          <p className="mt-1 flex items-center justify-end gap-1 text-xs text-ink-muted">
            <Clock3 className="size-3.5" aria-hidden />
            นัดรับได้ใน {offer.etaMin} นาที
          </p>
        </div>
      </div>
      {offer.message ? <p className="rounded-xl bg-cream px-3 py-2 text-sm text-ink-soft">“{offer.message}”</p> : null}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-ink-muted">{timeAgo(offer.createdAt) === "เมื่อสักครู่" ? "ส่งเมื่อสักครู่" : `ส่ง ${timeAgo(offer.createdAt)}`}</span>
        {status ? <Badge tone={status.tone}>{status.label}</Badge> : null}
      </div>
      {mode === "requester" && offer.status === "active" ? (
        <div className="flex gap-2">
          {chatHref ? (
            <Button asChild variant="secondary" size="sm" className="flex-1">
              <Link href={chatHref}>
                <MessageCircle aria-hidden />
                คุยก่อน
              </Link>
            </Button>
          ) : onDecline ? (
            <Button variant="secondary" size="sm" className="flex-1" onClick={onDecline}>
              ไม่เอาข้อเสนอนี้
            </Button>
          ) : null}
          <Button size="sm" className="flex-1" onClick={onAccept}>
            ยอมรับ · ค่ายืม {baht(offer.price)}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
