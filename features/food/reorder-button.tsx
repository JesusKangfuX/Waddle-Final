"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { data, type Task } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";

/** ออเดอร์ร้านที่สั่งซ้ำได้: มีร้าน · จบแล้ว (ได้ของ/ยกเลิก/หมดเวลา) */
export function canReorder(task: Task): boolean {
  return Boolean(task.storeId && task.items.length && (task.status === "released" || task.status === "cancelled" || task.status === "expired"));
}

/**
 * สั่งเหมือนเดิม — ใส่เมนูเดิมจากออเดอร์นี้ลงตะกร้าใหม่ (ล้างตะกร้าเดิม) แล้วไปหน้าตะกร้า
 * จับเมนูจากชื่อ · ตัวเลือกเสริมเดิมไม่ได้เก็บไว้ในออเดอร์ จึงใส่เป็นเมนูพื้นฐาน · เมนูที่หมด/ไม่มีแล้วข้ามไปและบอกผู้ใช้
 */
export function ReorderButton({ task, size = "lg", className }: { task: Task; size?: "sm" | "lg"; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  if (!canReorder(task) || !task.storeId) return null;
  const storeId = task.storeId;

  const run = async () => {
    setBusy(true);
    try {
      const store = await data.getStore(storeId);
      if (!store) throw new Error("ไม่พบร้านนี้แล้ว");
      const menu = await data.listMenu(storeId);
      const found = task.items.map((it) => ({ it, m: menu.find((x) => x.name === it.name) ?? menu.find((x) => it.name.startsWith(x.name)) }));
      const ok = found.filter((f) => f.m && !f.m.soldOut);
      const missing = found.length - ok.length;
      if (!ok.length) throw new Error("เมนูในออเดอร์นี้หมดหรือไม่มีแล้ว");
      await data.clearCart();
      for (const { it, m } of ok) {
        if (!m) continue;
        await data.addToCart(storeId, {
          itemId: m.id,
          storeId,
          storeName: store.name,
          name: m.name,
          art: store.category,
          photo: m.photo,
          basePrice: m.price,
          options: [],
          qty: it.qty,
          note: it.detail ?? "",
        });
      }
      const added = ok.length;
      toast(missing ? `ใส่ตะกร้าแล้ว ${added} รายการ · หมด/ไม่มีแล้ว ${missing} รายการ` : `ใส่ตะกร้าแล้ว ${added} รายการ · ตรวจตัวเลือกแล้วสั่งได้เลย`);
      router.push("/cart");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button size={size} variant="secondary" className={className} disabled={busy} onClick={run}>
      <RotateCcw aria-hidden /> สั่งเหมือนเดิม
    </Button>
  );
}
