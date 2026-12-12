"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { data, type Task } from "@/lib/data";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

/** ออเดอร์ร้านที่สั่งซ้ำได้: มีร้าน · จบแล้ว (ได้ของ/ยกเลิก/หมดเวลา) */
export function canReorder(task: Task): boolean {
  return Boolean(task.storeId && task.items.length && (task.status === "released" || task.status === "cancelled" || task.status === "expired"));
}

/**
 * สั่งเหมือนเดิม — ใส่เมนูเดิมจากออเดอร์นี้ลงตะกร้าใหม่ (ล้างตะกร้าเดิม) แล้วไปหน้าตะกร้า
 * จับเมนูจากชื่อ · ตัวเลือกเสริมคืนให้เท่าที่ยังมีในเมนู · เมนูที่หมด/ไม่มีแล้วข้ามไปและบอกผู้ใช้ (ออเดอร์หลายร้านใส่ครบทุกร้าน)
 */
export function ReorderButton({ task, size = "lg", className }: { task: Task; size?: "sm" | "lg"; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  // B-60: ตะกร้ามีของอยู่แล้ว → ถามก่อนล้าง (เดิมล้างทิ้งเงียบ ๆ)
  const [askReplace, setAskReplace] = useState(false);
  if (!canReorder(task) || !task.storeId) return null;
  const storeId = task.storeId;

  const run = async () => {
    setBusy(true);
    try {
      // ออเดอร์หลายร้าน: แยกรายการตามร้าน (ออเดอร์ใหม่เก็บ storeId ไว้ในรายการ · ออเดอร์เก่าอ่านจากชื่อร้านในวงเล็บหน้ารายละเอียด)
      const allStores = await data.listStores("all");
      const storeOf = (it: Task["items"][number]) => {
        if (it.storeId) return allStores.find((x) => x.id === it.storeId);
        const m = /^\(([^)]+)\)/.exec(it.detail ?? "");
        return (m && allStores.find((x) => x.name === m[1])) || allStores.find((x) => x.id === storeId);
      };
      const menus = new Map<string, Awaited<ReturnType<typeof data.listMenu>>>();
      const found: { it: Task["items"][number]; st: NonNullable<ReturnType<typeof storeOf>>; m?: Awaited<ReturnType<typeof data.listMenu>>[number] }[] = [];
      for (const it of task.items) {
        const st = storeOf(it);
        if (!st) continue;
        if (!menus.has(st.id)) menus.set(st.id, await data.listMenu(st.id));
        const menu = menus.get(st.id) ?? [];
        found.push({ it, st, m: menu.find((x) => x.name === it.name) ?? menu.find((x) => it.name.startsWith(x.name)) });
      }
      const ok = found.filter((f) => f.m && !f.m.soldOut);
      if (!ok.length) throw new Error("เมนูในออเดอร์นี้หมดหรือไม่มีแล้ว");
      await data.clearCart();
      let optionsLost = false;
      let added = 0;
      for (const { it, st, m } of ok) {
        if (!m) continue;
        // ตัวเลือกเสริมเดิม: จับจากชื่อในเมนูปัจจุบัน · ตัวที่หาไม่เจอต้องเลือกใหม่
        const options = (it.options ?? []).flatMap((o) => {
          for (const g of m.optionGroups) {
            const hit = g.options.find((x) => x.name === o.name);
            if (hit) return [{ groupId: g.id, optionId: hit.id, name: hit.name, price: hit.price }];
          }
          optionsLost = true;
          return [];
        });
        // ออเดอร์เก่าไม่ได้เก็บ note แยก: ตัดชื่อร้านในวงเล็บหน้ารายละเอียดออก ไม่ให้ซ้ำในใบเสร็จถัดไป
        const note = it.note ?? (it.options ? "" : (it.detail ?? "").replace(/^\([^)]*\)\s*·?\s*/, ""));
        const r = await data.addToCart(
          st.id,
          {
            itemId: m.id,
            storeId: st.id,
            storeName: st.name,
            name: m.name,
            art: st.category,
            photo: m.photo,
            basePrice: m.price,
            options,
            qty: it.qty,
            note,
          },
          { replace: false },
        );
        if (!r.split) added += 1;
      }
      if (!added) throw new Error("ใส่ตะกร้าไม่ได้ · ร้านในออเดอร์นี้อยู่คนละสถานที่");
      const skipped = task.items.length - added;
      toast(
        skipped
          ? optionsLost
            ? `ใส่ตะกร้าแล้ว ${added} รายการ · ${skipped} รายการหมดหรือไม่มีแล้ว · ตัวเลือกเสริมต้องเลือกใหม่`
            : `ใส่ตะกร้าแล้ว ${added} รายการ · ${skipped} รายการหมดหรือไม่มีแล้ว`
          : optionsLost
            ? `ใส่ตะกร้าแล้ว ${added} รายการ · ตัวเลือกเสริมบางอย่างต้องเลือกใหม่`
            : `ใส่ตะกร้าแล้ว ${added} รายการ · ตรวจตัวเลือกแล้วสั่งได้เลย`,
      );
      router.push("/cart");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const start = async () => {
    const cart = await data.getCart().catch(() => null);
    if (cart && cart.lines.length > 0) setAskReplace(true);
    else await run();
  };

  return (
    <>
      <Button size={size} variant="secondary" className={className} disabled={busy} onClick={start}>
        <RotateCcw aria-hidden /> สั่งเหมือนเดิม
      </Button>
      <ConfirmDialog
        open={askReplace}
        onOpenChange={setAskReplace}
        tone="primary"
        title="แทนที่ของในตะกร้า?"
        description="ตะกร้ามีของอยู่แล้ว · สั่งเหมือนเดิมจะล้างของในตะกร้าตอนนี้ แล้วใส่เมนูจากออเดอร์นี้แทน"
        confirmLabel="ล้างแล้วใส่ใหม่"
        cancelLabel="เก็บตะกร้าเดิม"
        onConfirm={() => void run()}
      />
    </>
  );
}
