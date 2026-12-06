"use client";

import Link from "next/link";
import { useDeferredValue, useState } from "react";
import { Search } from "lucide-react";
import { data, useQuery } from "@/lib/data";
import { baht, dateTime } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { Section } from "@/components/ui/section";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { StoreCard } from "@/features/food/store-card";
import { categoryOf } from "@/features/market/listing-meta";
import { activityCategory } from "@/features/activities/activity-meta";

const SUGGEST = ["ข้าวแกง", "ชาไทย", "หนังสือ", "พัดลม", "ฟุตซอล", "สลัด"];

export function SearchScreen() {
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query.trim());
  const { data: results } = useQuery(q ? `search:${q}` : null, () => data.search(q));
  const total = results ? results.stores.length + results.menuItems.length + results.listings.length + results.activities.length : 0;

  return (
    <>
      <TopBar title="ค้นหา" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        <label className="relative block">
          <span className="sr-only">คำค้นหา</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink" aria-hidden />
          <Input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาร้าน เมนู ของในตลาด กิจกรรม"
            className="rounded-full pl-12"
          />
        </label>
        {!q ? (
          <Section title="ลองค้นหา">
            <div className="flex flex-wrap gap-2">
              {SUGGEST.map((s) => (
                <Chip key={s} onClick={() => setQuery(s)}>
                  {s}
                </Chip>
              ))}
            </div>
          </Section>
        ) : results && total === 0 ? (
          <EmptyState goose="searching" title={`ไม่พบ “${q}”`} description="ลองคำที่สั้นลง หรือค้นหาชื่อร้าน" />
        ) : results ? (
          <>
            {results.stores.length ? (
              <Section title="ร้าน">
                {results.stores.map((s) => (
                  <StoreCard key={s.id} store={s} />
                ))}
              </Section>
            ) : null}
            {results.menuItems.length ? (
              <Section title="เมนู">
                {results.menuItems.map((m) => (
                  <Card key={m.id} asChild interactive>
                    <Link href={`/food/${m.storeId}/${m.id}`} className="flex items-center gap-3 p-3">
                      <Thumb art={m.art} title={m.name} size="sm" />
                      <span className="flex-1">
                        <span className="block font-semibold">{m.name}</span>
                        <span className="text-sm text-ink-muted">{m.storeName}</span>
                      </span>
                      <span className="font-bold">{baht(m.price)}</span>
                    </Link>
                  </Card>
                ))}
              </Section>
            ) : null}
            {results.listings.length ? (
              <Section title="ตลาด">
                {results.listings.map((l) => {
                  const cat = categoryOf(l.category);
                  return (
                    <Card key={l.id} asChild interactive>
                      <Link href={`/market/${l.id}`} className="flex items-center gap-3 p-3">
                        <Thumb icon={cat.icon} tone={l.tone} size="sm" />
                        <span className="flex-1 font-semibold">{l.title}</span>
                        <span className="font-bold">{baht(l.price)}</span>
                      </Link>
                    </Card>
                  );
                })}
              </Section>
            ) : null}
            {results.activities.length ? (
              <Section title="กิจกรรม">
                {results.activities.map((a) => {
                  const cat = activityCategory(a.category);
                  return (
                    <Card key={a.id} asChild interactive>
                      <Link href={`/activities/${a.id}`} className="flex items-center gap-3 p-3">
                        <Thumb icon={cat.icon} tone={cat.tone} size="sm" />
                        <span className="flex-1">
                          <span className="block font-semibold">{a.title}</span>
                          <span className="text-sm text-ink-muted">{dateTime(a.startAt)}</span>
                        </span>
                      </Link>
                    </Card>
                  );
                })}
              </Section>
            ) : null}
          </>
        ) : null}
      </div>
    </>
  );
}
