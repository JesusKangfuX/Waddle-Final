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
