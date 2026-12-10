import type { Cart, CartLine } from "@/lib/data/types";

export function linePrice(line: Pick<CartLine, "basePrice" | "options">) {
  return line.basePrice + line.options.reduce((s, o) => s + o.price, 0);
}

/** ยอดประมาณการฝั่งหน้าบ้าน (เฟส 6 คำนวณจริงที่เซิร์ฟเวอร์) */
export function cartTotals(cart: Cart, fee = 0) {
  const itemsTotal = cart.lines.reduce((s, l) => s + linePrice(l) * l.qty, 0);
  const count = cart.lines.reduce((s, l) => s + l.qty, 0);
  return { itemsTotal, count, fee, total: itemsTotal + fee };
}

/** ค่าหิ้วขั้นต่ำของออเดอร์ร้านอาหาร: 1-3 ชิ้น ฿10 · 4-5 ชิ้น ฿15 · 6 ชิ้นขึ้นไป ฿20 */
export function cartMinFee(itemCount: number) {
  return itemCount >= 6 ? 20 : itemCount >= 4 ? 15 : 10;
}
