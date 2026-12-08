"use client";

import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { data, useMutation, useQuery, type Role } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const MODE_HOME: Record<Role, string> = { user: "/", ant: "/ant", shop: "/shop/manage" };
const MODE_HINT: Record<Role, string> = {
  user: "งาน ตะกร้า แชท และประกาศที่สร้างในเครื่องนี้จะกลับเป็นข้อมูลตัวอย่างตั้งต้น",
  ant: "ข้อมูลทั้งหมดกลับเป็นตัวอย่างตั้งต้น มีงานให้รับและงานที่กำลังทำให้ดูทันที",
  shop: "ข้อมูลทั้งหมดกลับเป็นตัวอย่างตั้งต้น แล้วเปิดร้านตัวอย่างพร้อมสินค้า 7 ชิ้นและออเดอร์ย้อนหลัง 40 รายการให้ดูทันที",
};

/** ปุ่ม “เริ่มข้อมูลเดโมใหม่” ใช้ได้ทุกโหมด — เริ่มใหม่แล้วอยู่โหมดเดิม (โหมดร้านค้าได้ร้านตัวอย่างเต็ม ๆ) */
export function ResetDemoButton({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useQuery("session", () => data.getSession());
  const reset = useMutation(data.resetDemo);
  const [open, setOpen] = useState(false);
  const mode: Role = pathname.startsWith("/ant") ? "ant" : pathname.startsWith("/shop") ? "shop" : pathname === "/" ? "user" : (session?.role ?? "user");

  return (
    <>
      <Button variant="secondary" className={className} onClick={() => setOpen(true)}>
        <RotateCcw aria-hidden /> เริ่มข้อมูลเดโมใหม่
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>เริ่มข้อมูลเดโมใหม่?</DialogTitle>
          <DialogDescription>{MODE_HINT[mode]}</DialogDescription>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <DialogClose asChild>
              <Button variant="secondary">ยกเลิก</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={reset.pending}
              onClick={async () => {
                const res = await reset.mutate(mode);
                setOpen(false);
                if (res.ok) {
                  toast("เริ่มข้อมูลเดโมใหม่แล้ว", "success");
                  router.push(MODE_HOME[mode]);
                  router.refresh();
                }
              }}
            >
              เริ่มใหม่
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
