"use client";

import Link from "next/link";
import { notificationsForMode } from "@/lib/notification-mode";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, BriefcaseBusiness, ChevronRight, Eye, Heart, LogIn, Search, ShieldCheck } from "lucide-react";
import { WaddleMark } from "@/components/ui/logo";
import { ArtTile } from "@/components/ui/task-art";
import { data, useQuery } from "@/lib/data";
import { toast } from "@/lib/toast";
import { baht, clock } from "@/lib/format";
import { useCapabilities } from "@/components/ui/access";
import { OutsiderNote } from "@/components/ui/outsider-note";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { PickupPointPicker } from "@/components/ui/pickup-point-picker";
import { GigTile, HireSteps } from "@/features/freelance/freelance-bits";
import { PromoCarousel } from "@/features/home/promo-carousel";
import { WalletCard } from "@/features/home/wallet-card";
import { HOME_SERVICES, ServiceGrid } from "@/features/home/service-grid";
import { BrandRow } from "@/features/home/brand-row";
import { CompactProductCard } from "@/features/market/market-cards";
import { ArtIcon } from "@/components/ui/art-icon";
import { CAMPUS_SERVICES } from "@/lib/campus";

/**
 * H1 หน้าแรก (D-114 ออกแบบใหม่ ตามบรีฟ)
 * ที่อยู่ในมอ + หัวใจที่ชื่นชอบ → ป้ายโฆษณาเลื่อนซ้ายขวา → ค้นหา → กระเป๋า Waddle (เติมเงินได้ทันที)
 * → บริการ 6 อย่าง (Food · ร้านค้า · ตลาดนักศึกษา · ฝากงานในมอ · จ้างฟรีแลนซ์ · อื่น ๆ) → แบรนด์ในมอ → ร้านแนะนำ → ท้ายหน้า
 * ตะกร้าลอยมุมขวาล่าง (CartFab ใน MobileFrame)
 */
export function HomeScreen() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const { data: notes } = useQuery("notifications", () => data.listNotifications());
  const { data: cart } = useQuery("cart", () => data.getCart());
  const { data: rounds } = useQuery("rounds", () => data.listRounds());
  const nextRound = [...(rounds ?? [])].filter((r) => r.slotsLeft > 0).sort((a, b) => a.departAt.localeCompare(b.departAt))[0];
  const { data: points } = useQuery("pickup-points", () => data.listPickupPoints());
  const { data: favorites } = useQuery("favorites", () => data.getFavoriteStoreIds());
  const { caps, me, guest, known } = useCapabilities();
  const { data: session } = useQuery("session", () => data.getSession());
  const unread = notificationsForMode(notes, "user")?.filter((n) => !n.read).length ?? 0;
  // หน้าแรกเต็ม (ส่งที่ · รอบสั่งรวม · บริการในมอ · แบรนด์) = คน มจธ. และบุคคลทั่วไปที่เข้าสู่ระบบแล้ว (D-133)
  const kmutt = known && !guest && (caps.isKmutt || caps.canRequest);
  // อยู่โหมดรับงาน (สลับไว้แล้ว เช่น จากบอร์ดงาน) แล้วกดย้อนมาหน้าแรก → หน้าแรกของโหมดรับงาน (D-056)
  const runner = Boolean(session?.loggedIn && session.role === "ant");
  const shopMode = Boolean(session?.loggedIn && session.role === "shop");
  useEffect(() => {
    if (runner) router.replace("/ant");
    else if (shopMode) router.replace("/shop/manage");
  }, [runner, shopMode, router]);
  if (runner || shopMode) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-5 pb-6">
      {/* P-17: หัวข้อหลักของหน้าสำหรับโปรแกรมอ่านหน้าจอ (หน้าแรกไม่มีแถบชื่อหน้า) */}
      <h1 className="sr-only">Waddle หน้าแรก</h1>
      <header className="-mb-1.5 flex items-center gap-2.5 px-4 pt-4">
        <Link href="/" aria-label="Waddle หน้าแรก" className="shrink-0 rounded-full lg:hidden outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          <WaddleMark className="size-11" />
        </Link>
        {kmutt ? (
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <p className="px-2 text-xs leading-none text-ink-muted">ส่งที่ (ในมอ)</p>
            <div>
              <PickupPointPicker
                variant="chip"
                id="home-location"
                label="ส่งที่"
                value={cart?.pickupPointId ?? "pp-lecture"}
                onChange={(id) => {
                  void data.setCartPickup(id);
                  const name = points?.find((p) => p.id === id)?.name;
                  if (name) toast(`ส่งที่ “${name}” แล้ว`, "success");
                }}
              />
            </div>
          </div>
        ) : (
          <h1 className="min-w-0 flex-1 text-xl font-semibold leading-tight text-ink">{me ? `สวัสดี ${me.name} 👋` : "Waddle"}</h1>
        )}
        {!known ? null : guest ? (
          <Button asChild size="sm">
            <Link href="/login">
              <LogIn aria-hidden /> เข้าสู่ระบบ
            </Link>
          </Button>
        ) : (
          <>
            <Link
              href="/favorites"
              aria-label={`ที่ชื่นชอบ${favorites?.length ? ` ${favorites.length} ร้าน` : ""}`}
              className="press relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <Heart className="size-5" aria-hidden />
              {favorites?.length ? <span className="absolute right-2 top-2 size-2.5 rounded-full bg-red-600 ring-2 ring-white" /> : null}
            </Link>
            <Link
              href="/notifications"
              aria-label={`แจ้งเตือน${unread ? ` ${unread} รายการใหม่` : ""}`}
              className="press relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <Bell className="size-5" aria-hidden />
              {unread ? <span className="absolute right-2.5 top-2.5 size-2.5 rounded-full bg-red-600 ring-2 ring-white" /> : null}
            </Link>
          </>
        )}
      </header>

      {/* ค้นหารวมทุกอย่าง (อาหาร ร้าน ตลาด ฟรีแลนซ์ งานในมอ) */}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          router.push(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : "/search");
        }}
        className="relative px-4"
      >
        <label htmlFor="home-search" className="sr-only">
          ค้นหา
        </label>
        <Search className="pointer-events-none absolute left-7 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input
          id="home-search"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={!known ? "ค้นหา" : kmutt ? "ค้นหาร้าน เมนู งาน ฟรีแลนซ์" : "ค้นหาฟรีแลนซ์ เช่น ทำเว็บ ถ่ายรูป"}
          enterKeyHint="search"
          className="h-11 w-full rounded-xl text-base border border-ink/5 bg-white pl-10 pr-4 shadow-soft outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
        />
      </form>

      <PromoCarousel />

      {/* รอบสั่งรวม: ฝากไปกับคนที่ไปร้านอยู่แล้ว ค่าหิ้วหารกัน — โปรโมตบนหน้าแรกให้เห็นตั้งแต่เข้าแอป */}
      {kmutt && !guest && nextRound ? (
        <Link href="/food/rounds" className="press mx-4 flex items-center gap-3 rounded-2xl bg-sky-100 p-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          <ArtTile emoji="🛵" className="rounded-full bg-white" />
          <span className="min-w-0 flex-1 text-sm text-ink-soft">
            <span className="block font-semibold text-ink">{`สั่งรวมรอบ · ค่าหิ้วเหลือ ${baht(nextRound.feeShare)}`}</span>
            {`รอบถัดไปออก ${clock(nextRound.departAt)} · ว่างอีก ${nextRound.slotsLeft} ที่${(rounds?.length ?? 0) > 1 ? ` · ทั้งหมด ${rounds?.length} รอบ` : ""}`}
          </span>
          <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
        </Link>
      ) : null}

      {me && !caps.canRequest ? (
        <div className="mx-4 flex items-start gap-3 rounded-2xl bg-sun-100 p-3">
          <Eye className="mt-0.5 size-5 shrink-0 text-sun-700" aria-hidden />
          <div className="min-w-0 flex-1 text-sm text-ink-soft">
            <p className="font-semibold text-ink">ตอนนี้ดูได้อย่างเดียว</p>
            <p>{caps.next ?? "ระบบกำลังตรวจข้อมูล"}</p>
          </div>
          <Button asChild size="sm">
            <Link href="/verify">ยืนยัน</Link>
          </Button>
        </div>
      ) : null}

      {!guest && known ? <WalletCard /> : null}

      {/* ระหว่างโหลดบัญชี โชว์โครงหน้าแทนพื้นที่ว่าง (เดิมดูเหมือนหน้าคนยังไม่ล็อกอินแวบหนึ่ง) */}
      {!known ? (
        <div className="px-4">
          <ListSkeleton rows={3} />
        </div>
      ) : kmutt ? (
        <>
          <ServiceGrid />
          <CampusServices />
          <section aria-labelledby="home-brands" className="flex flex-col gap-3 px-4">
            <div className="flex items-end justify-between gap-3">
              <h2 id="home-brands" className="text-lg font-semibold text-ink">
                แบรนด์ที่มีในมอ
              </h2>
              <Link href="/food" className="inline-flex min-h-8 items-center text-sm font-semibold text-orange-700 hover:underline">
                ดูทั้งหมด
                <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
            <BrandRow />
          </section>
          <FeaturedFood />
          <FeaturedFreelance />
          {/* รับงานได้เฉพาะคน มจธ. → บุคคลทั่วไปไม่ต้องเห็นการ์ดหารายได้ */}
          {caps.isKmutt ? <EarnCard /> : null}
        </>
      ) : (
        <>
          <ServiceGrid services={HOME_SERVICES.filter((s) => s.key === "freelance" || s.key === "market")} />
          <section aria-labelledby="home-how" className="flex flex-col gap-3 px-4">
            <h2 id="home-how" className="text-lg font-semibold text-ink">
              จ้างยังไง
            </h2>
            <HireSteps />
            {guest || !caps.canRequest ? <OutsiderNote /> : null}
            {guest ? (
              <Link href="/login" className="flex items-center gap-3 rounded-2xl bg-white p-3.5 text-sm shadow-soft">
                <BriefcaseBusiness className="size-5 shrink-0 text-ink-soft" aria-hidden />
                <span className="flex-1 text-ink-soft">
                  <span className="block font-semibold text-ink">เป็นนักศึกษา มจธ.?</span>
                  เข้าสู่ระบบด้วยอีเมลมหาวิทยาลัย เพื่อฝากงานในมอ หรือรับงานหารายได้
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
              </Link>
            ) : null}
          </section>
        </>
      )}

      <Link href="/safety" className="mx-4 flex items-center gap-3 rounded-2xl bg-white p-3.5 text-sm text-ink-soft shadow-soft">
        <ShieldCheck className="size-5 shrink-0 text-grass-700" aria-hidden />
        <span className="flex-1">
          <span className="block font-semibold text-ink">คนรับงานทุกคนเป็นนักศึกษา มจธ. ที่ยืนยันแล้ว</span>
        </span>
        <ChevronRight className="size-5 shrink-0" aria-hidden />
      </Link>
    </div>
  );
}

/** บริการในมอ: ฝากงานด่วนแต่ละแบบ (เลื่อนซ้ายขวา) — เดิมต้องกด “อื่น ๆ” ถึงจะเห็น · อาหารมีช่องของตัวเองแล้วจึงไม่ซ้ำ */
const HOME_CAMPUS_KEYS = ["parcel", "buy", "print", "deliver", "carry", "queue", "borrow", "laundry", "gift", "library", "other"];
const homeCampus = HOME_CAMPUS_KEYS.flatMap((k) => CAMPUS_SERVICES.filter((s) => s.key === k));

function CampusServices() {
  return (
    <section aria-labelledby="home-campus-services" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3 px-4">
        <div className="min-w-0">
          <h2 id="home-campus-services" className="text-lg font-semibold text-ink">
            บริการในมอ
          </h2>
          <p className="text-sm text-ink-muted">ฝากงานด่วน คนในมอรับทำให้</p>
        </div>
        <Link href="/campus" className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="no-scrollbar flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-2 pt-0.5">
        {homeCampus.map((s) => (
          <li key={s.key} className="flex snap-start">
            <Link
              href={s.href}
              className="press flex w-[104px] flex-col items-center gap-1.5 rounded-[22px] bg-white px-2 pb-3 pt-3.5 text-center shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <ArtIcon emoji={s.emoji} className="size-11" />
              <span className="text-sm font-semibold leading-tight text-ink">{s.short}</span>
              <span className="line-clamp-2 text-[11px] leading-snug text-ink-muted">{s.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** ของกินแนะนำจากตลาดนักศึกษา (ของกิน ขนม เครื่องดื่ม ขายดีก่อน) — แตะแล้วเข้าหน้าสินค้า แชทถามร้านได้ */
function FeaturedFood() {
  const { data: items } = useQuery("market:home-food", () => data.listMarketItems({ sort: "popular" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const picks = (items ?? []).filter((i) => ["food", "snack", "drink"].includes(i.category) && i.status === "available").slice(0, 8);
  if (!picks.length) return null;
  return (
    <section aria-labelledby="home-stores" className="flex flex-col gap-2.5">
      <div className="flex items-end justify-between gap-3 px-4">
        <h2 id="home-stores" className="min-w-0 text-lg font-semibold text-ink">
          ของกินแนะนำจากตลาดนักศึกษา
        </h2>
        <Link href="/market?category=food" className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="no-scrollbar flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-2 pt-0.5">
        {picks.map((it) => (
          <li key={it.id} className="flex">
            <CompactProductCard item={it} seller={users?.find((u) => u.id === it.sellerId)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** ฟรีแลนซ์แนะนำ: บริการที่จ้างบ่อยและรีวิวดี (เลื่อนซ้ายขวา) */
function FeaturedFreelance() {
  const { data: gigs } = useQuery("gigs:all:", () => data.listGigs({ category: "all" }));
  const { data: users } = useQuery("users", () => data.listUsers());
  const picks = [...(gigs ?? [])].sort((x, y) => y.ordersDone - x.ordersDone || y.rating - x.rating).slice(0, 8);
  if (!picks.length) return null;
  return (
    <section aria-labelledby="home-promos" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3 px-4">
        <div className="min-w-0">
          <h2 id="home-promos" className="text-lg font-semibold text-ink">
            ฟรีแลนซ์แนะนำ
          </h2>
          <p className="text-sm text-ink-muted">บริการที่จ้างบ่อย รีวิวดี</p>
        </div>
        <Link href="/freelance" className="inline-flex min-h-8 shrink-0 items-center text-sm font-semibold text-orange-700 hover:underline">
          ดูทั้งหมด
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
      <ul className="no-scrollbar flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
        {picks.map((g) => (
          <li key={g.id} className="flex snap-start">
            <GigTile gig={g} owner={users?.find((u) => u.id === g.ownerId)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** ชวนนักศึกษาที่ยืนยันแล้วเปิดบริการฟรีแลนซ์ — พาไปหน้า ตั้งค่า ที่เปลี่ยนโหมดได้ (D-059) */
function EarnCard() {
  return (
    <Link href="/settings" className="press mx-4 flex items-center gap-3 rounded-[24px] bg-grass-100 p-3.5 text-left outline-none focus-visible:ring-4 focus-visible:ring-grass-500/40">
      <ArtTile emoji="💼" className="bg-white" />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">หารายได้กับ Waddle</span>
        <span className="block truncate text-sm text-ink-soft">เปลี่ยนเป็นโหมดรับงานได้ที่ ตั้งค่า</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}
