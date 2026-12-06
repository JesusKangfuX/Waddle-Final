"use client";

import Link from "next/link";
import { useState } from "react";
import { Ban, Flag, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * SOS · รายงาน · บล็อก — ต้องอยู่ในทุกหน้างาน (BRIEF: กฎความปลอดภัย)
 * onBlock: ผู้เรียกส่งการกระทำจริง (ผ่าน lib/data) เข้ามา
 */
export function SafetyActions({
  taskId,
  userId,
  userName,
  onBlock,
  className,
}: {
  taskId?: string;
  userId?: string;
  userName?: string;
  onBlock?: () => void | Promise<void>;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const reportTarget = taskId ? `task:${taskId}` : userId ? `user:${userId}` : "";
  const sosHref = taskId ? `/sos?task=${taskId}` : "/sos";
  return (
    <div className={cn("flex flex-col gap-2", className)} data-safety-actions>
      <div className="grid grid-cols-3 gap-2">
        <Button asChild variant="danger" size="sm">
          <Link href={sosHref}>
            <Siren aria-hidden />
            SOS
          </Link>
        </Button>
        <Button asChild variant="secondary" size="sm">
          <Link href={`/report?target=${reportTarget}`}>
            <Flag aria-hidden />
            รายงาน
          </Link>
        </Button>
        <Button variant="secondary" size="sm" disabled={!userId} onClick={() => setOpen(true)}>
          <Ban aria-hidden />
          บล็อก
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>บล็อก{userName ? ` ${userName}` : "ผู้ใช้นี้"}?</DialogTitle>
          <DialogDescription>
            จะไม่เห็นงาน แชท และประกาศของกันและกันอีก งานที่กำลังทำอยู่ยังติดตามได้จนจบ ปลดบล็อกได้ที่หน้าตั้งค่า
          </DialogDescription>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <DialogClose asChild>
              <Button variant="secondary">ยกเลิก</Button>
            </DialogClose>
            <Button
              variant="danger"
              onClick={async () => {
                await onBlock?.();
                setOpen(false);
              }}
            >
              บล็อก
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
