"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "@/lib/toast";

/**
 * "หายและเด้งออกทันที": ถ้าสถานะเปลี่ยนเป็นหมดเวลาระหว่างที่เปิดหน้าอยู่ → แจ้งแล้วพาออกจากหน้านั้น
 * (เปิดหน้าที่หมดเวลาไปแล้วจากประวัติจะไม่ถูกเด้ง)
 */
export function useKickOutOnExpire(status: string | undefined, href: string, message: string) {
  const router = useRouter();
  const prev = useRef(status);
  useEffect(() => {
    const before = prev.current;
    prev.current = status;
    if (before === "open" && status === "expired") {
      toast(message, "info", 4000);
      router.replace(href);
    }
  }, [status, href, message, router]);
}
