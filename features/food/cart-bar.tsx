"use client";

import Link from "next/link";
import { ShoppingBasket } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { baht } from "@/lib/format";
import { cartTotals } from "@/features/food/cart-math";

/** แถบตะกร้าลอยด้านล่าง (แสดงเมื่อมีของในตะกร้า) */
export function CartBar({ storeId }: { storeId?: string }) {
  const { data: cart } = useQuery("cart", () => data.getCart());
  if (!cart || cart.lines.length === 0) return null;
  if (storeId && cart.storeId !== storeId) return null;
  const { count, itemsTotal } = cartTotals(cart);
  return (
    <div className="fixed inset-x-0 bottom-[calc(14px+env(safe-area-inset-bottom))] z-30 mx-auto w-full max-w-[430px] px-4">
      <Link
        href="/cart"
        className="press flex h-16 items-center gap-3 rounded-full border border-line bg-orange-500 pl-2 pr-5 text-ink shadow-float"
      >
        <span className="relative grid size-12 place-items-center rounded-full border border-line bg-white">
          <ShoppingBasket className="size-6" aria-hidden />
          <span className="absolute -right-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full border border-white bg-ink px-1 text-xs font-bold text-white">
            {count}
          </span>
        </span>
        <span className="flex-1 font-bold">ดูตะกร้า</span>
        <span className="font-display text-xl font-bold">{baht(itemsTotal)}</span>
      </Link>
    </div>
  );
}
