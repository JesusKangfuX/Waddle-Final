"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

/**
 * กล่องยืนยันก่อนทำสิ่งที่ย้อนกลับไม่ได้ (ลบ ยกเลิก ถอนตัว โอนเงิน ออกจากระบบ ฯลฯ)
 * ปุ่มยืนยันอยู่ขวา ปุ่มกลับอยู่ซ้าย — กดพื้นหลัง/Esc = ไม่ทำ
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "ไม่ใช่ตอนนี้",
  tone = "danger",
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** danger = ลบ/ยกเลิก · primary = ยืนยันทั่วไป (เช่น โอนเงิน รับงาน) */
  tone?: "danger" | "primary";
  /** คืน false เพื่อไม่ปิดกล่อง (เช่น ฟอร์มในกล่องยังไม่ครบ) */
  onConfirm: () => Promise<boolean | void> | boolean | void;
  children?: React.ReactNode;
}) {
  const [pending, setPending] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(v) => !pending && onOpenChange(v)}>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <DialogClose asChild>
            <Button variant="secondary" disabled={pending}>
              {cancelLabel}
            </Button>
          </DialogClose>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            loading={pending}
            onClick={async () => {
              setPending(true);
              try {
                const keepOpen = (await onConfirm()) === false;
                if (!keepOpen) onOpenChange(false);
              } finally {
                setPending(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** ปุ่มที่ต้องยืนยันก่อนทำ (รวมปุ่ม + กล่องยืนยันไว้ในตัว) */
export function ConfirmButton({
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  onConfirm,
  children,
  ...buttonProps
}: Omit<ButtonProps, "onClick" | "title"> & {
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  onConfirm: () => Promise<boolean | void> | boolean | void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...buttonProps} onClick={() => setOpen(true)}>
        {children}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        tone={tone}
        onConfirm={onConfirm}
      />
    </>
  );
}
