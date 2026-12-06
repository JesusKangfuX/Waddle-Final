import Link from "next/link";
import { Bike, Clock } from "lucide-react";
import type { Store } from "@/lib/data/types";
import { baht } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ExampleTag } from "@/components/ui/example-tag";
import { RatingStars } from "@/components/ui/task-bits";
import { Thumb } from "@/components/ui/thumb-art";

/** การ์ดร้าน (ใช้ในหน้าแรกและหน้ารายการร้าน) */
export function StoreCard({ store }: { store: Store }) {
  return (
    <Card asChild interactive className={store.isOpen ? undefined : "opacity-75"}>
      <Link href={`/food/${store.id}`} className="flex items-center gap-3 p-3">
        <Thumb art={store.category} title={store.name} tone={store.tone} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate font-bold text-ink">{store.name}</p>
            {!store.isOpen ? <Badge tone="neutral" size="sm">ปิดอยู่</Badge> : null}
          </div>
          <p className="truncate text-sm text-ink-muted">{store.tagline}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
            <RatingStars value={store.rating} />
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4" aria-hidden />
              {store.etaMin} นาที
            </span>
            <span className="inline-flex items-center gap-1">
              <Bike className="size-4" aria-hidden />
              ค่าหิ้ว {baht(store.fee)}
            </span>
          </div>
        </div>
        {store.isExample ? <ExampleTag className="self-start" compact /> : null}
      </Link>
    </Card>
  );
}
