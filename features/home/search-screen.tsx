"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { ChevronRight, LoaderCircle, Search } from "lucide-react";
import { ArtGlyph, ArtTile } from "@/components/ui/task-art";
import { data, useQuery } from "@/lib/data";
import { baht, dateTime } from "@/lib/format";
import { CAMPUS_SERVICES } from "@/lib/campus";
import { matchesQuery } from "@/lib/search";
import { useCapabilities } from "@/components/ui/access";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/field";
import { KeepWords } from "@/components/ui/keep-words";
import { Section } from "@/components/ui/section";
import { Thumb } from "@/components/ui/thumb-art";
import { TopBar } from "@/components/ui/top-bar";
import { StoreCard } from "@/features/food/store-card";
import { GigCard } from "@/features/freelance/freelance-bits";
import { categoryOf } from "@/features/market/listing-meta";
import { activityCategory } from "@/features/activities/activity-meta";

const SUGGEST = ["ทำเว็บ", "ถ่ายรูป", "ติวคณิต", "โลโก้", "ปริ้นงาน", "ซักผ้า", "ก๋วยเตี๋ยว", "ชาไทย"];

/** ร้านทั้งหมด + เมนูทุกร้าน (ค้นหาฝั่งเครื่องด้วยคำค้นแบบแยกคำ + คำพ้อง) */
async function loadCatalog() {
  // ร้านเก่าที่ไม่อยู่ในโรงอาหารไหน (เหลือไว้ให้ประวัติงานเปิดได้) ไม่ต้องค้นเจอ (D-090)
  const stores = (await data.listStores("all")).filter((s) => s.canteen || s.ownerId);
  // เมนูทุกร้านในคำขอเดียว (เดิมยิงทีละร้าน ~37 คำขอ ผลขึ้นช้า ~10 วิ · D-124)
  const menus = await data.listMenus(stores.map((s) => s.id));
  const names = new Map(stores.map((s) => [s.id, s.name]));
  return { stores, menu: menus.map((m) => ({ ...m, storeName: names.get(m.storeId) ?? "" })) };
}

/** ทางไปต่อเมื่อหาไม่เจอ: โพสต์หาฟรีแลนซ์ / ฝากซื้อ พร้อมคำที่ค้น */
function FallbackLink({ href, emoji, title, body }: { href: string; emoji: string; title: string; body: string }) {
  return (
    <Link
      href={href}
      className="press flex items-center gap-3 rounded-2xl border border-dashed border-orange-500/50 bg-white px-3.5 py-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
    >
      <ArtGlyph emoji={emoji} className="text-[20px]" />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold text-ink">{title}</span>
        <span className="block text-xs text-ink-muted">{body}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/** H2 ค้นหาทุกอย่างในที่เดียว: ฟรีแลนซ์ → งานในมอ → ร้านและเมนู → ตลาด → กิจกรรม (ทุกส่วนค้นแบบแยกคำ + คำพ้อง) */
export function SearchScreen() {
  const initial = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(initial);
  const q = useDeferredValue(query.trim());
  const { caps, known, guest } = useCapabilities();
  // งานในมอ = เฉพาะคน มจธ. · ผู้เยี่ยมชมยังเห็นได้ (อาจเป็นคน มจธ. ที่ยังไม่เข้าสู่ระบบ)
  const outsider = known && !guest && !caps.isKmutt;
  const kmutt = known && !guest && caps.isKmutt;
  const { data: gigs } = useQuery(q ? `gigs:all:${q}` : null, () => data.listGigs({ category: "all", query: q }));
  // โหลดร้าน/เมนูไว้ตั้งแต่เปิดหน้า (ระหว่างที่ยังพิมพ์) → กดค้นแล้วเจอร้านทันที
  const { data: catalog } = useQuery("search:catalog", loadCatalog);
  // B-123: ไม่โชว์ของที่ขายแล้ว (เหมือนหน้าตลาด)
  const { data: listings } = useQuery(q ? `listings:search:${q}` : null, async () => (await data.listListings({ query: q })).filter((l) => l.status !== "sold"));
  const { data: activities } = useQuery(q ? "activities:all" : null, () => data.listActivities("all"));
  // B-73: ค้นของหาย/ได้คืนด้วย (เดิมค้น "หูฟัง" ไม่เจอประกาศของหาย)
  const { data: lostFound } = useQuery(q ? "lostfound" : null, () => data.listLostFound());
  // B-73: พิมพ์แล้วลิงก์อัปเดตตาม → รีเฟรช/แชร์ลิงก์แล้วคำค้นไม่หาย
  useEffect(() => {
    const url = new URL(window.location.href);
    if ((url.searchParams.get("q") ?? "") === q) return;
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }, [q]);
  const { data: users } = useQuery("users", () => data.listUsers());
  const campus = q && !outsider ? CAMPUS_SERVICES.filter((s) => matchesQuery([s.label, s.short, s.hint], q)) : [];
  const stores = q ? (catalog?.stores ?? []).filter((s) => matchesQuery([s.name, s.tagline, s.location], q)) : [];
  const menuItems = q ? (catalog?.menu ?? []).filter((m) => matchesQuery([m.name, m.description, m.section], q)) : [];
  const acts = q ? (activities ?? []).filter((a) => matchesQuery([a.title, a.description, a.place], q)) : [];
  const lost = q ? (lostFound ?? []).filter((p) => p.status === "open" && matchesQuery([p.title, p.description, p.place], q)) : [];
  const loaded = Boolean(gigs && catalog && listings && activities && lostFound);
  const total = (gigs?.length ?? 0) + campus.length + stores.length + menuItems.length + (listings?.length ?? 0) + acts.length + lost.length;
  const enc = encodeURIComponent(q);

  // ค้นของกิน (เจอเมนู/ร้าน แต่ไม่เจอบริการฟรีแลนซ์) → ไม่ชวนโพสต์หาฟรีแลนซ์ เช่น ค้น "กะเพรา"
  const foodOnly = !gigs?.length && (menuItems.length > 0 || stores.length > 0);
  // ระหว่างโหลดยังไม่ชวน "โพสต์หาฟรีแลนซ์" (ดูเหมือนหาไม่เจอ ทั้งที่ผลยังมาไม่ครบ)
  const fallbacks =
    q && loaded ? (
      <div className="flex flex-col gap-2">
        {foodOnly ? null : (
          <FallbackLink href={`/freelance/post?q=${enc}`} emoji="📣" title={gigs?.length ? "ไม่เจอคนที่ใช่? โพสต์งาน" : `โพสต์หาฟรีแลนซ์ “${q}”`} body="บอกว่าอยากได้อะไร ให้ฟรีแลนซ์เสนอราคาเข้ามาให้เลือก" />
        )}
        {kmutt ? <FallbackLink href={`/request/new?category=buy&title=${enc}`} emoji="🛒" title={`ฝากซื้อ “${q}”`} body="ให้เพื่อนในมอที่ว่างซื้อมาส่ง · ตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน" /> : null}
      </div>
    ) : null;

  return (
    <>
      <TopBar title="ค้นหา" backHref="/" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        <label className="relative block">
          <span className="sr-only">คำค้นหา</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink" aria-hidden />
          <Input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={outsider ? "ค้นหาฟรีแลนซ์ ตลาด กิจกรรม" : "ค้นหางาน ฟรีแลนซ์ ร้านค้า"}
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
        ) : loaded && total === 0 ? (
          <>
            <EmptyState
              goose="searching"
              title={`ไม่พบ “${q.length > 40 ? `${q.slice(0, 40)}…` : q}”`}
              description={<KeepWords text="ลองคำที่สั้นลงหรือคำอื่น เช่น “เว็บ” “ถ่ายรูป” “ปริ้น” — หรือให้คนช่วยตามด้านล่าง" />}
            />
            {fallbacks}
          </>
        ) : (
          <>
            {gigs?.length ? (
              <Section title={`ฟรีแลนซ์ (${gigs.length})`} action={{ label: "ดูในหน้าฟรีแลนซ์", href: `/freelance/category/all?q=${enc}` }}>
                <ul className="flex flex-col gap-3">
                  {gigs.slice(0, 4).map((g) => (
                    <li key={g.id}>
                      <GigCard gig={g} owner={users?.find((u) => u.id === g.ownerId)} />
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {campus.length ? (
              <Section title="ฝากงานในมอ">
                <ul className="flex flex-col gap-2">
                  {campus.map((s) => (
                    <li key={s.key}>
                      <Link href={s.href} className="press flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
                        <ArtTile emoji={s.emoji} className="size-10 rounded-xl" artClassName="size-7" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink">{s.short}</span>
                          <span className="block text-xs text-ink-muted">{s.hint}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>
            ) : null}
            {stores.length ? (
              <Section title="ร้าน">
                {stores.map((s) => (
                  <StoreCard key={s.id} store={s} />
                ))}
              </Section>
            ) : null}
            {menuItems.length ? (
              <Section title="เมนู">
                {menuItems.map((m) => (
                  <Card key={m.id} asChild interactive>
                    <Link href={`/food/${m.storeId}/${m.id}`} className="flex items-center gap-3 p-3">
                      <Thumb art={m.art} photo={m.photo} size="sm" />
                      <span className="flex-1">
                        <span className="block font-semibold">{m.name}</span>
                        {/* บอกหมวดด้วย: เมนูชื่อซ้ำกันคนละหมวด เช่น อเมซอน ร้อน ฿50 / เย็น ฿55 (D-126) */}
                        <span className="text-sm text-ink-muted">{m.section ? `${m.storeName} · ${m.section}` : m.storeName}</span>
                      </span>
                      <span className="font-bold">{baht(m.price)}</span>
                    </Link>
                  </Card>
                ))}
              </Section>
            ) : null}
            {listings?.length ? (
              <Section title="ตลาด">
                {listings.map((l) => {
                  const cat = categoryOf(l.category);
                  return (
                    <Card key={l.id} asChild interactive>
                      <Link href={`/market/${l.id}`} className="flex items-center gap-3 p-3">
                        <Thumb emoji={cat.emoji} photo={l.photo} tone={l.tone} size="sm" />
                        <span className="flex-1 font-semibold">
                          {l.title}
                          {l.status === "reserved" ? <span className="ml-1.5 text-xs font-normal text-ink-muted">(มีคนจองแล้ว)</span> : null}
                        </span>
                        <span className="font-bold">{baht(l.price)}</span>
                      </Link>
                    </Card>
                  );
                })}
              </Section>
            ) : null}
            {acts.length ? (
              <Section title="กิจกรรม">
                {acts.map((a) => {
                  const cat = activityCategory(a.category);
                  return (
                    <Card key={a.id} asChild interactive>
                      <Link href={`/activities/${a.id}`} className="flex items-center gap-3 p-3">
                        <Thumb emoji={cat.emoji} tone={cat.tone} size="sm" />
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
            {lost.length ? (
              <Section title="ของหาย / ได้คืน">
                {lost.map((p) => (
                  <Card key={p.id} asChild interactive>
                    <Link href={`/lost-found/${p.id}`} className="flex items-center gap-3 p-3">
                      <Thumb emoji={p.type === "lost" ? "🔍" : "📦"} tone={p.type === "lost" ? "orange" : "grass"} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{p.title}</span>
                        <span className="text-sm text-ink-muted">{`${p.type === "lost" ? "ของหาย" : "เก็บได้"} · ${p.place}`}</span>
                      </span>
                    </Link>
                  </Card>
                ))}
              </Section>
            ) : null}
            {loaded ? null : (
              <p role="status" className="flex items-center justify-center gap-2 py-3 text-sm text-ink-muted">
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                {`กำลังค้นหา “${q}”…`}
              </p>
            )}
            {fallbacks}
          </>
        )}
      </div>
    </>
  );
}
