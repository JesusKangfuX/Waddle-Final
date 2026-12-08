"use client";

import Link from "next/link";
import { useState } from "react";
import { MoreHorizontal, PencilLine, Trash2 } from "lucide-react";
import { Button, IconButton } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/**
 * ปุ่ม ⋯ ท้ายแถวโพสต์ของฉัน → แก้ไข / ลบ (D-071)
 * ลบ = ย้อนกลับไม่ได้ → ถามยืนยันอีกครั้งเสมอ
 */
export function RowMenu({
  title,
  editHref,
  editNote,
  deleteLabel = "ลบโพสต์",
  deleteDescription,
  onDelete,
}: {
  title: string;
  editHref: string;
  /** บอกผลของการแก้ไข เช่น ข้อเสนอเดิมจะถูกปิด */
  editNote: string;
  deleteLabel?: string;
  deleteDescription: string;
  onDelete: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <IconButton size="icon-sm" variant="ghost" aria-label={`ตัวเลือก: ${title}`} icon={<MoreHorizontal />} onClick={() => setOpen(true)} />
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetTitle>{title}</SheetTitle>
          <SheetDescription>{editNote}</SheetDescription>
          <div className="mt-4 flex flex-col gap-2">
            <Button asChild variant="soft">
              <Link href={editHref} onClick={() => setOpen(false)}>
                <PencilLine aria-hidden /> แก้ไข
              </Link>
            </Button>
            <Button
              variant="secondary"
              className="border-red-100 bg-red-100 text-red-700 hover:bg-red-100"
              onClick={() => {
                setOpen(false);
                setConfirm(true);
              }}
            >
              <Trash2 aria-hidden /> {deleteLabel}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              ปิด
            </Button>
          </div>
        </SheetContent>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`${deleteLabel}?`}
        description={`${title} — ${deleteDescription}`}
        confirmLabel={deleteLabel}
        cancelLabel="ไม่ลบ"
        onConfirm={async () => ((await onDelete()) ? undefined : false)}
      />
    </>
  );
}
