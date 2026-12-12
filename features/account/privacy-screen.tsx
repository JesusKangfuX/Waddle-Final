"use client";

import Link from "next/link";
import { useState } from "react";
import { data, useMutation, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { TopBar } from "@/components/ui/top-bar";

/** ข้อมูลที่แอปเก็บ ใช้ทำอะไร เก็บนานแค่ไหน และสิทธิ์ของผู้ใช้ตาม PDPA (B-109) */
const SECTIONS: { title: string; items: string[] }[] = [
  {
    title: "ข้อมูลที่เราเก็บ",
    items: [
      "บัญชี: ชื่อ อีเมล ชื่อผู้ใช้ รูปโปรไฟล์ คณะ/ชั้นปี",
      "ยืนยันตัวตน: รหัสนักศึกษา และรูปบัตรนักศึกษา (รูปบัตรลบทิ้งหลังตรวจเสร็จ เก็บแค่ผลการตรวจ)",
      "การใช้งาน: งานที่ฝาก/รับ ออเดอร์ ประกาศขาย รีวิว และรายการเงินในกระเป๋า (เดโม ไม่มีเงินจริง)",
      "การติดต่อ: เบอร์โทร รายละเอียดจุดส่ง/เลขห้อง (แสดงให้คนรับงานเฉพาะหลังชำระเงิน) และข้อความแชท",
    ],
  },
  {
    title: "ใช้ทำอะไร",
    items: ["จับคู่คนฝากงานกับคนรับงาน และให้ทั้งสองฝ่ายติดต่อกันได้", "ตรวจว่าเป็นคน มจธ. ก่อนให้รับงานหรือขายของ", "คัดกรองข้อความต้องห้าม และตรวจสอบเมื่อมีการแจ้งปัญหาหรือข้อพิพาท"],
  },
  {
    title: "เก็บนานแค่ไหน",
    items: ["เก็บตลอดที่บัญชียังเปิดอยู่ · โครงงานนี้เป็นเดโมของรายวิชา ข้อมูลทั้งหมดถูกล้างเมื่อจบโครงงาน", "ไม่ขายหรือส่งข้อมูลให้บุคคลภายนอก"],
  },
  {
    title: "สิทธิ์ของคุณ (พ.ร.บ.คุ้มครองข้อมูลส่วนบุคคล)",
    items: ["ขอดู แก้ไข หรือขอลบข้อมูลของคุณได้ · แก้ไขโปรไฟล์ได้เองในหน้าโปรไฟล์", "ขอลบบัญชีได้จากปุ่มด้านล่าง ทีมจะลบบัญชีและข้อมูลส่วนตัวภายใน 7 วัน"],
  },
];

export function PrivacyScreen() {
  const { data: session } = useQuery("session", () => data.getSession());
  const report = useMutation(data.createReport);
  const [sent, setSent] = useState(false);
  return (
    <>
      <TopBar title="นโยบายความเป็นส่วนตัว" backHref={session?.loggedIn ? "/profile" : "/welcome"} />
      <div className="flex flex-col gap-4 px-4 pb-10 pt-1">
        {SECTIONS.map((s) => (
          <Card key={s.title} className="p-4">
            <h2 className="text-base font-semibold text-ink">{s.title}</h2>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-soft">
              {s.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ul>
          </Card>
        ))}
        {session?.loggedIn ? (
          sent ? (
            <p className="rounded-xl bg-grass-100 px-4 py-3 text-sm text-grass-700">ส่งคำขอลบบัญชีแล้ว · ทีมจะติดต่อกลับทางแจ้งเตือนภายใน 7 วัน</p>
          ) : (
            <ConfirmButton
              variant="secondary"
              title="ขอลบบัญชีและข้อมูลส่วนตัว?"
              description="ทีมจะลบบัญชี ประกาศ และข้อมูลส่วนตัวของคุณภายใน 7 วัน · งานที่ยังไม่จบต้องปิดให้เรียบร้อยก่อน · ลบแล้วกู้คืนไม่ได้"
              confirmLabel="ส่งคำขอลบบัญชี"
              cancelLabel="ไม่ลบ"
              onConfirm={async () => {
                if ((await report.mutate({ type: "general", id: "general" }, "other", "ขอลบบัญชีและข้อมูลส่วนตัว (PDPA)")).ok) {
                  setSent(true);
                  toast("ส่งคำขอลบบัญชีแล้ว", "success");
                }
              }}
            >
              ขอลบบัญชี
            </ConfirmButton>
          )
        ) : (
          <Button asChild variant="secondary">
            <Link href="/login">เข้าสู่ระบบเพื่อขอลบบัญชี</Link>
          </Button>
        )}
      </div>
    </>
  );
}
