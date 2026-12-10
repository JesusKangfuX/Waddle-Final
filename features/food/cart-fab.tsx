"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingBasket } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { cartTotals } from "@/features/food/cart-math";
import { baht } from "@/lib/format";

/** หน้าที่แสดงตะกร้าลอย (ไม่โผล่ทับแถบปุ่มล่างของหน้ากรอกข้อมูล) */
function showsFab(path: string) {
  if (
    [
      "/",
      "/food",
      "/market",
      "/shop",
      "/favorites",
      "/search",
      "/services",
      "/campus",
    ].includes(path)
  )
    return true;
  return /^\/food\/[^/]+$/.test(path) && path !== "/food/rounds";
}

/**
 * ตะกร้าลอยมุมขวาล่าง (D-114) — เห็นง่ายทุกหน้าที่เลือกซื้อ แตะแล้วเข้าไป เพิ่ม/ลด ดูราคา และสั่งหลายเมนูพร้อมกัน
 * ตะกร้าเดียวต่อกลุ่มร้านในศูนย์อาหารเดียวกัน · คนละที่ = แยกออเดอร์ (มีป๊อปอัปแจ้งตอนใส่ตะกร้า)
 */
export function CartFab() {
  const path = usePathname();
  const { data: cart } = useQuery("cart", () => data.getCart());
  if (!showsFab(path) || !cart || cart.lines.length === 0) return null;
  const { count, itemsTotal } = cartTotals(cart);
  const nav = path === "/";
  return (
    <>
      {/* ที่ว่างท้ายหน้า ให้รายการสุดท้าย (เช่น ปุ่ม + ของเมนูแถวล่าง) ไม่ถูกตะกร้าลอยบัง */}
      <div aria-hidden className="h-20" />
      <div
        className={`pointer-events-none fixed inset-x-0 z-40 mx-auto flex w-full max-w-[430px] justify-end px-4 ${nav ? "bottom-[calc(96px+env(safe-area-inset-bottom))]" : "bottom-[calc(20px+env(safe-area-inset-bottom))]"}`}
      >
        <Link
          href="/cart"
          aria-label={`ตะกร้า ${count} ชิ้น ${baht(itemsTotal)}`}
          className="press pointer-events-auto relative flex h-14 items-center gap-2 rounded-full bg-orange-500 pl-4 pr-5 text-white shadow-float outline-none focus-visible:ring-4 focus-visible:ring-orange-500/40"
        >
          <ShoppingBasket className="size-6" aria-hidden />
          <span className="text-base font-semibold">{baht(itemsTotal)}</span>
          <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1 text-xs font-bold text-white ring-2 ring-cream">
            {count}
          </span>
        </Link>
      </div>
    </>
  );
}
