"use client";

import { useSearchParams } from "next/navigation";
import { data, useQuery, type CartLineOption, type ServiceKind, type Task } from "@/lib/data";
import { REQUEST_CATEGORIES } from "@/lib/requests";

/*
 * "ฝากซ้ำ" — เอางานเดิมของฉันมากรอกฟอร์มให้ (หน้าแรก → การ์ดฝากซ้ำ → ฟอร์มที่กรอกไว้แล้ว แค่ติ๊กกฎแล้วโพสต์)
 * ฟอร์มรับ ?again=<taskId> · อาหารใส่เมนูเดิมกลับลงตะกร้าแทน
 */

/** งานเดิมของฉันจาก ?again= · undefined = กำลังโหลด · null = ไม่มี/ไม่ใช่งานของฉัน/คนละประเภท */
export function useAgainTask(kind: ServiceKind): Task | null | undefined {
  const id = useSearchParams().get("again");
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  if (!id) return null;
  if (!tasks) return undefined;
  return tasks.find((t) => t.id === id && t.kind === kind) ?? null;
}

/** งานแบบไหนฝากซ้ำได้ (ซื้อจากตลาดเป็นของชิ้นเดียว ฝากซ้ำไม่ได้) */
export function canRepeat(t: Task): boolean {
  if (t.kind === "food") return Boolean(t.storeId);
  return ["parcel", "gift", "laundry", "library", "custom"].includes(t.kind);
}

/** ลิงก์ฟอร์มที่กรอกงานเดิมไว้ให้ (อาหารใช้ reorderFood แทน) */
export function againHref(t: Task): string {
  return t.kind === "custom" ? `/request/new?again=${t.id}` : `/${t.kind}?again=${t.id}`;
}

/** หมวดของงาน "ฝากอื่น ๆ" เดิม (เก็บไว้ในรายการแรก เช่น "ช่วยยกของ") */
export function customCategoryOf(t: Task) {
  const detail = t.items[0]?.detail ?? "";
  return REQUEST_CATEGORIES.find((c) => c.key !== "borrow" && detail.startsWith(c.label))?.key ?? "other";
}

/**
 * ใส่เมนูเดิมกลับลงตะกร้า: จับตัวเลือก (เผ็ดน้อย ไข่ดาว ฯลฯ) จากชื่อ ที่เหลือเป็นหมายเหตุ · ข้ามเมนูที่หมดแล้ว
 * คืนจำนวนรายการที่ใส่ได้
 */
export async function reorderFood(t: Task): Promise<number> {
  if (!t.storeId) return 0;
  const menu = await data.listMenu(t.storeId);
  const lines = t.items.flatMap((it) => {
    const m = menu.find((x) => x.name === it.name && !x.soldOut);
    if (!m) return [];
    const options: CartLineOption[] = [];
    const rest: string[] = [];
    for (const part of (it.detail ?? "").split(" · ").map((s) => s.trim()).filter(Boolean)) {
      const hit = m.optionGroups.flatMap((g) => g.options.map((o) => ({ g, o }))).find(({ o }) => o.name === part);
      if (hit) options.push({ groupId: hit.g.id, optionId: hit.o.id, name: hit.o.name, price: hit.o.price });
      else rest.push(part);
    }
    return [{ itemId: m.id, name: m.name, art: m.art, basePrice: m.price, options, qty: it.qty, note: rest.join(" · ") }];
  });
  if (!lines.length) return 0;
  await data.clearCart();
  for (const line of lines) await data.addToCart(t.storeId, line);
  return lines.length;
}
