import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Listing, PickupPoint } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Thumb } from "@/components/ui/thumb-art";
import { categoryOf, CONDITION_LABEL } from "@/features/market/listing-meta";
import { cn } from "@/lib/utils";

export function ListingCard({ listing, point, className }: { listing: Listing; point?: PickupPoint; className?: string }) {
  const cat = categoryOf(listing.category);
  const sold = listing.status === "sold";
  return (
    <Card asChild interactive className={cn("overflow-hidden", sold && "opacity-70", className)}>
      <Link href={`/market/${listing.id}`} className="flex h-full flex-col">
        <div className="relative">
          {listing.photo ? (
            // eslint-disable-next-line @next/next/no-img-element -- รูปสินค้าตัวอย่างใน public/ หรือรูปที่ผู้ขายอัปโหลด
            <img src={listing.photo} alt="" loading="lazy" className="aspect-[4/3] w-full border-b border-line object-cover" />
          ) : (
            <Thumb emoji={cat.emoji} tone={listing.tone} className="aspect-[4/3] h-auto w-full rounded-none border-0 border-b border-line p-6" />
          )}
          <span className="absolute left-2 top-2 flex gap-1">
            {sold ? (
              <Badge tone="ink" size="sm">
                ขายแล้ว
              </Badge>
            ) : null}
          </span>
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink" translate="no">{listing.title}</p>
          <p className="font-display text-lg font-bold text-ink">{baht(listing.price)}</p>
          <div className="mt-auto flex flex-col gap-1">
            {/* ของกิน/เครื่องดื่ม/ขนมไม่มี "สภาพสินค้า" */}
            {["food", "snack", "drink"].includes(listing.category) ? null : (
              <Badge tone="grass" size="sm" className="w-fit">
                {CONDITION_LABEL[listing.condition]}
              </Badge>
            )}
            {point ? (
              <span className="flex items-center gap-1 text-xs text-ink-muted">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{point.name}</span>
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </Card>
  );
}
