"use client";

import { Heart } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** หัวใจชื่นชอบร้าน — กดแล้วไปอยู่ในหน้า “ที่ชื่นชอบ” (หัวใจมุมบนขวาของหน้าแรก) ไว้สั่งซ้ำ */
export function FavoriteButton({
  storeId,
  itemId,
  name,
  className,
  ownerId,
}: {
  storeId?: string;
  itemId?: string;
  name?: string;
  className?: string;
  /** เจ้าของสินค้า/ร้าน → ของตัวเองไม่ต้องมีหัวใจ */
  ownerId?: string;
}) {
  const { data: storeIds } = useQuery("favorites", () => data.getFavoriteStoreIds());
  const { data: itemIds } = useQuery("favorites-items", () => data.getFavoriteItemIds());
  const { data: session } = useQuery(ownerId ? "session" : null, () => data.getSession());
  const on = Boolean(itemId ? itemIds?.includes(itemId) : storeId ? storeIds?.includes(storeId) : false);
  if (ownerId && session?.loggedIn && session.userId === ownerId) return null;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={on ? `เอา${name ?? "รายการนี้"}ออกจากที่ชื่นชอบ` : `เก็บ${name ?? "รายการนี้"}ไว้ในที่ชื่นชอบ`}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const now = itemId ? await data.toggleFavoriteItem(itemId) : await data.toggleFavoriteStore(storeId ?? "");
        toast(now ? "เก็บไว้ในที่ชื่นชอบแล้ว" : "เอาออกจากที่ชื่นชอบแล้ว", "success");
      }}
      className={cn(
        // P-14: พื้นที่กดใหญ่กว่าวงกลมที่เห็น (ปุ่มเล็ก 28–32px บนการ์ด) — after: ขยายออกรอบละ 8px
        "press relative grid size-8 shrink-0 place-items-center rounded-full bg-white/95 text-ink shadow-soft outline-none after:absolute after:-inset-2 after:rounded-full after:content-[''] focus-visible:ring-4 focus-visible:ring-orange-500/30",
        className,
      )}
    >
      <Heart className={cn("size-4", on ? "fill-red-600 text-red-600" : "text-ink-soft")} aria-hidden />
    </button>
  );
}
