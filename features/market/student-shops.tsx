"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { data, useQuery, type UserSummary } from "@/lib/data";
import { Avatar } from "@/components/ui/avatar";
import { Section } from "@/components/ui/section";
import { cn } from "@/lib/utils";

/**
 * ร้านของนักศึกษาแบบวงกลม (เหมือนสตอรี่) = รูปโปรไฟล์ของผู้ขาย → หน้าโปรไฟล์ร้าน · วงแหวนส้ม = ติดตามอยู่
 * (ย้ายจากหน้าแรกมาอยู่หน้าตลาด — หน้าแรกเหลือแค่ทางเข้าตลาดทางเดียว)
 */
export function StudentShops({ className }: { className?: string }) {
  const { data: items } = useQuery("market:sellers", () => data.listMarketItems({ sort: "popular" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: following } = useQuery("my-following", () => data.listFollowing());
  const sellers: { user: UserSummary; label: string }[] = [];
  for (const item of items ?? []) {
    if (sellers.some((x) => x.user.id === item.sellerId)) continue;
    const u = users?.find((x) => x.id === item.sellerId);
    if (u) sellers.push({ user: u, label: item.shopName ?? u.name });
  }
  return (
    <Section title="ร้านของนักศึกษา" id="home-student-shops" className={className}>
      <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {sellers.map(({ user: u, label }) => {
          const followed = following?.some((f) => f.id === u.id);
          return (
            <li key={u.id} className="shrink-0">
              <Link href={`/users/${u.id}`} className="group flex w-20 flex-col items-center gap-1.5 outline-none">
                <span className={cn("press relative grid size-[72px] place-items-center rounded-full bg-white shadow-soft", followed ? "ring-2 ring-orange-500" : "ring-2 ring-ink/8")}>
                  <Avatar name={u.name} tone={u.tone} src={u.avatar} size="lg" verified={u.verified} />
                </span>
                <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{label}</span>
                {followed ? <span className="sr-only">ติดตามอยู่</span> : null}
              </Link>
            </li>
          );
        })}
        <li className="shrink-0">
          <Link href="/profile/storefront" className="group flex w-20 flex-col items-center gap-1.5 outline-none">
            <span className="grid size-[72px] place-items-center rounded-full border-2 border-dashed border-ink/30 bg-white text-ink-soft group-hover:border-orange-500 group-hover:text-orange-600">
              <Plus className="size-7" strokeWidth={2.2} aria-hidden />
            </span>
            <span className="text-center text-xs font-medium leading-tight text-ink">จัดหน้าร้านเลย</span>
          </Link>
        </li>
      </ul>
    </Section>
  );
}
