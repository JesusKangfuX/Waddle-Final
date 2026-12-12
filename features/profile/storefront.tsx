"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  Ban,
  BellPlus,
  BriefcaseBusiness,
  Clock3,
  Eye,
  Check,
  ChevronLeft,
  Flag,
  ImagePlus,
  Menu,
  MessageCircle,
  Palette,
  PencilLine,
  Pin,
  Plus,
  Share2,
  Store,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { ArtTile, StarGlyph } from "@/components/ui/task-art";
import { data, useMutation, useQuery, type BannerTheme, type MarketItem, type ProfileReview, type StorefrontView, type UserSummary } from "@/lib/data";
import { baht, shortDate, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { AVATAR_PRESETS, Avatar, GooseFace } from "@/components/ui/avatar";
import { AvatarCropper } from "@/components/ui/avatar-cropper";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { KeepWords } from "@/components/ui/keep-words";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { joinFaculty, KMUTT_FACULTIES, OUTSIDER_PREFIX, outsiderNote, parseFaculty, STUDY_LEVELS, type StudyLevel } from "@/lib/faculties";
import { ProductArt } from "@/components/ui/market-art";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Coin } from "@/features/rewards/coin";
import { ReviewFilter, type StarFilter } from "@/components/ui/review-filter";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopBar } from "@/components/ui/top-bar";
import { ProductCard } from "@/features/market/market-cards";
import { GigCard } from "@/features/freelance/freelance-bits";
import { GateSheet, useCapabilities } from "@/components/ui/access";
import { cn } from "@/lib/utils";
import { goBack } from "@/lib/nav-history";
import { demoBots } from "@/lib/demo-scope";

/* ================================================================== */
/* แบนเนอร์หลังรูปโปรไฟล์                                                */
/* ================================================================== */

export const BANNER_THEMES: Record<BannerTheme, { label: string; bg: string }> = {
  orange: { label: "ส้มสด", bg: "bg-gradient-to-br from-orange-100 to-orange-500" },
  pink: { label: "ชมพูหวาน", bg: "bg-gradient-to-br from-pink-100 to-pink-400" },
  sky: { label: "ฟ้าใส", bg: "bg-gradient-to-br from-sky-100 to-sky-300" },
  mint: { label: "มิ้นต์", bg: "bg-gradient-to-br from-mint-100 to-mint-400" },
  grape: { label: "องุ่น", bg: "bg-gradient-to-br from-grape-100 to-grape-400" },
  sun: { label: "เหลืองแดด", bg: "bg-gradient-to-br from-sun-100 to-sun-400" },
  sunset: { label: "พระอาทิตย์ตก", bg: "bg-gradient-to-br from-sun-300 via-orange-500 to-pink-400" },
  ocean: { label: "ทะเล", bg: "bg-gradient-to-br from-sky-300 to-grape-400" },
  forest: { label: "ป่าเขียว", bg: "bg-gradient-to-br from-mint-400 to-grass-700" },
  night: { label: "ค่ำคืน", bg: "bg-gradient-to-br from-grape-700 to-ink" },
  peach: { label: "พีช", bg: "bg-gradient-to-br from-orange-100 to-pink-100" },
  lilac: { label: "ไลแลค", bg: "bg-gradient-to-br from-grape-100 to-sky-100" },
};

export function StorefrontBanner({ theme, image, headline, className, children }: { theme: BannerTheme; image?: string; headline?: string; className?: string; children?: React.ReactNode }) {
  const t = BANNER_THEMES[theme];
  return (
    <div className={cn("relative h-44 overflow-hidden", t.bg, className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปที่ผู้ขายอัปโหลดเอง (data URL)
        <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <span aria-hidden className="absolute -right-10 -top-16 size-56 rounded-full bg-[rgb(255_255_255/0.25)]" />
          <span aria-hidden className="absolute right-24 top-20 size-24 rounded-full bg-[rgb(255_255_255/0.2)]" />
        </>
      )}
      {headline ? (
        <p className="absolute bottom-4 right-4 max-w-[58%] rounded-2xl bg-white/95 px-3 py-1.5 text-right text-[15px] font-semibold leading-snug text-ink shadow-soft">
          <KeepWords text={headline} />
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** ย่อรูปที่อัปโหลดให้เหลือกว้างไม่เกิน 960px (JPEG) เพื่อเก็บในเครื่องได้ */
async function fileToBanner(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("เลือกไฟล์รูปภาพเท่านั้น");
  if (file.size > 12 * 1024 * 1024) throw new Error("รูปใหญ่เกิน 12MB");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 960 / img.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.78);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ================================================================== */
/* U2 หน้าโปรไฟล์ร้าน (ทุกคนมี) — แบบตะกร้า TikTok                        */
/* ================================================================== */

const REVIEW_TAGS = ["ของดีตรงปก", "อร่อย", "ส่งไว", "ตอบแชทไว", "แพ็กดี", "น่ารัก เป็นกันเอง"];

export function SellerProfileScreen({ userId, own = false }: { userId?: string; own?: boolean } = {}) {
  const router = useRouter();
  const params = useParams<{ id?: string }>();
  const id = userId ?? params.id ?? "";
  const { data: user, loading } = useQuery(`user:${id}`, () => data.getUser(id));
  const { data: sf } = useQuery(`storefront:${id}`, () => data.getStorefront(id));
  const { data: items } = useQuery(`market:seller:${id}`, () => data.listMarketItems({ sellerId: id, sort: "popular" }));
  const { data: reviews } = useQuery(`profile-reviews:${id}`, () => data.listProfileReviews(id));
  const [starFilter, setStarFilter] = useState<StarFilter>("all");
  const shownReviews = (reviews ?? []).filter((r) => starFilter === "all" || Math.round(r.rating) === starFilter);
  const { data: gigs } = useQuery(`gigs:owner:${id}`, () => data.listGigs({ ownerId: id }));
  const sp = useSearchParams();
  const tabParam = sp.get("tab");
  // ?preview=1 = "โปรไฟล์ที่คนอื่นเห็น" ของฉันเอง: แสดงแบบที่คนอื่นเห็นจริง ไม่มีปุ่มของเจ้าของ และกดปุ่มของผู้เยี่ยมชมไม่ได้
  const preview = sp.get("preview") === "1";
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: session } = useQuery("session", () => data.getSession());
  const follow = useMutation(data.setFollow);
  const openThread = useMutation(data.openThread);
  const block = useMutation(data.blockUser);
  const unblock = useMutation(data.unblockUser);
  const demoNew = useMutation(data.demoSellerPostNew);
  // ?review=1 (มาจากปุ่ม "รีวิวผู้ฝาก" หลังงานเสร็จ) เปิดแผ่นรีวิวให้เลย
  const [reviewOpen, setReviewOpen] = useState(sp.get("review") === "1");
  const [blockOpen, setBlockOpen] = useState(false);
  const { guest, caps } = useCapabilities();
  const [gate, setGate] = useState(false);

  if (loading && !user) return <PageSkeleton />;
  if (!user)
    return (
      <>
        <TopBar title="โปรไฟล์" backHref="/" />
        <EmptyState goose="error" title="ไม่พบผู้ใช้นี้" />
      </>
    );
  const owner = !guest && (sf?.isMe ?? session?.userId === user.id);
  const isMe = owner && !preview;
  const blocked = session?.blockedUserIds.includes(user.id);
  const myReview = reviews?.find((r) => r.source === "profile" && r.fromId === session?.userId);
  // หัวหน้า = ชื่อคน (ร้านเป็นส่วนหนึ่งของโปรไฟล์)
  const displayName = user.name;
  const hasGigs = Boolean(gigs?.length);
  const gigOrders = gigs?.reduce((s, g) => s + g.ordersDone, 0) ?? 0;
  const gigReviews = gigs?.reduce((s, g) => s + g.reviews.length, 0) ?? 0;
  const gigRating = gigReviews ? (gigs ?? []).reduce((s, g) => s + g.rating * g.reviews.length, 0) / gigReviews : 0;
  const replyHours = gigs?.length ? Math.min(...gigs.map((g) => g.responseHours)) : 0;
  // แท็บแรก = งานหลักของคนนี้: บริการ (ถ้ามี) เว้นแต่ขายของได้มากกว่างานฟรีแลนซ์ชัดเจน
  // บุคคลทั่วไปขายของในตลาดนักศึกษาไม่ได้ → ไม่มีแท็บสินค้า/ปุ่มลงขายที่กดแล้วเจอทางตัน
  const outsiderUser = isMe ? !caps.isKmutt : user.faculty.startsWith("บุคคลทั่วไป");
  const showItems = Boolean(items?.length) || (!outsiderUser && (isMe || !hasGigs));
  const firstTab = tabParam === "services" || tabParam === "items" || tabParam === "reviews" ? tabParam : showItems ? "items" : hasGigs ? "services" : "reviews";

  const toggleFollow = async () => {
    if (guest) return setGate(true);
    if (!sf) return;
    const next = !sf.following;
    if (!(await follow.mutate(user.id, next)).ok) return;
    toast(next ? `ติดตาม ${displayName} แล้ว — ลงของใหม่เมื่อไรจะแจ้งเตือน` : "เลิกติดตามแล้ว", next ? "success" : "info");
  };
  const shareProfile = async () => {
    const url = `${window.location.origin}/users/${user.id}`;
    try {
      if (navigator.share) await navigator.share({ title: displayName, url });
      else {
        await navigator.clipboard.writeText(url);
        toast("คัดลอกลิงก์โปรไฟล์แล้ว", "success");
      }
    } catch {
      /* ผู้ใช้กดยกเลิกการแชร์ */
    }
  };
  const chat = async () => {
    if (guest) return setGate(true);
    const res = await openThread.mutate({ userId: user.id, title: sf?.shopName ? `คุยกับร้าน ${sf.shopName}` : `คุยกับ ${user.name}` });
    if (res.ok) router.push(`/chat/${res.value}`);
  };

  return (
    <div className="pb-10">
      {preview && owner ? (
        <div className="sticky top-0 z-30 flex items-center gap-2 bg-ink px-4 py-2.5 text-sm text-white">
          <Eye className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">ตัวอย่าง: หน้านี้คือสิ่งที่คนอื่นเห็น · ปุ่มกดไม่ได้</span>
          <Link href="/profile" className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">
            เสร็จ
          </Link>
        </div>
      ) : null}

      {/* แถบบนแบบ IG (D-070): ย้อนกลับ · ชื่อ · ≡ ตั้งค่า (เฉพาะโปรไฟล์ของฉัน) */}
      <div className="sticky top-0 z-20 flex h-14 items-center gap-2 bg-cream/95 px-2 backdrop-blur">
        {own ? <span className="w-2" /> : <IconButton aria-label="ย้อนกลับ" variant="ghost" size="icon-sm" icon={<ChevronLeft className="size-6" />} onClick={() => goBack(router, "/")} />}
        <p className="flex min-w-0 flex-1 items-center gap-1 text-lg font-semibold text-ink">
          <span className="truncate">{displayName}</span>
          {user.verified ? <BadgeCheck className="size-4.5 shrink-0 fill-sky-500 text-white" aria-label="ยืนยันตัวตนแล้ว" /> : null}
        </p>
        {isMe ? <IconButton aria-label="เหรียญและรางวัล" variant="ghost" size="icon-sm" icon={<Coin className="size-6 text-[13px]" />} onClick={() => router.push("/rewards")} /> : null}
        {isMe ? <IconButton aria-label="ตั้งค่า" variant="ghost" size="icon-sm" icon={<Menu className="size-6" />} onClick={() => router.push("/settings")} /> : null}
      </div>

      {/* แบนเนอร์ด้านหลัง (ธีม/รูปที่ร้านตั้ง) · รูปโปรไฟล์ซ้อนขอบล่าง (D-074) */}
      <StorefrontBanner theme={sf?.theme ?? "orange"} image={sf?.bannerImage} className="h-32" />

      <div className="relative px-4">
        {/* รูป (วงแหวนสีธีมร้านแบบสตอรี่) + ตัวเลข 3 ช่องข้างรูปแบบ IG: ผู้ติดตาม · กำลังติดตาม · รีวิว */}
        <div className="-mt-12 flex items-end gap-3">
          <div className="relative shrink-0">
            <span className={cn("flex rounded-full p-[3px]", BANNER_THEMES[sf?.theme ?? "orange"].bg)}>
              <span className="flex rounded-full bg-cream p-[3px]">
                <Avatar name={user.name} tone={user.tone} src={user.avatar} size="xl" />
              </span>
            </span>
          </div>
          <dl className="grid flex-1 grid-cols-3 pb-1 text-center">
            <ProfileStat value={sf?.followers ?? "–"} label="ผู้ติดตาม" href={isMe ? "/profile/followers" : undefined} />
            <ProfileStat value={sf?.followingCount ?? "–"} label="กำลังติดตาม" href={isMe ? "/profile/followers?tab=following" : undefined} />
            <ProfileStat
              value={
                <span className="inline-flex items-center gap-1">
                  <StarGlyph className="text-[13px]" />
                  {sf?.reviewCount ? sf.rating.toFixed(1) : "ใหม่"}
                </span>
              }
              label={`${sf?.reviewCount ?? 0} รีวิว`}
            />
          </dl>
        </div>

        <div className="mt-3">
          <h1 className="text-base font-semibold leading-tight text-ink">{displayName}</h1>
          {user.username ? <p className="text-sm text-ink-muted">@{user.username}</p> : null}
          <p className="text-sm text-ink-muted">
            {user.faculty}
            {user.year ? ` ปี ${user.year}` : ""}
          </p>
          {sf?.shopName || sf?.soldTotal ? (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm">
              <Store className="size-4 shrink-0 text-orange-700" aria-hidden />
              {sf.shopName ? <span className="font-medium text-orange-700">ร้าน {sf.shopName}</span> : null}
              {sf.soldTotal ? (
                <span className="text-ink-soft">
                  {sf.shopName ? "· " : ""}ขายแล้ว {sf.soldTotal} ชิ้น
                </span>
              ) : null}
            </p>
          ) : null}
          {user.bio ? (
            <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink" translate="no">
              {user.bio}
            </p>
          ) : null}
          {hasGigs ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
              <span className="flex items-center gap-1 font-semibold text-ink">
                <BriefcaseBusiness className="size-4 text-sky-700" aria-hidden /> ฟรีแลนซ์
              </span>
              <span>จ้างแล้ว {gigOrders} ครั้ง</span>
              <span className="flex items-center gap-1">
                <Clock3 className="size-4" aria-hidden /> ตอบแชทใน ~{replyHours} ชม.
              </span>
              {gigReviews ? (
                <span className="flex items-center gap-1">
                  <StarGlyph className="text-[13px]" />
                  {gigRating.toFixed(1)} ({gigReviews} รีวิวงาน)
                </span>
              ) : null}
            </p>
          ) : null}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {isMe ? (
            <>
              <Button asChild size="sm" variant="secondary">
                <Link href="/profile/storefront">
                  <PencilLine aria-hidden /> แก้ไขโปรไฟล์
                </Link>
              </Button>
              <Button size="sm" variant="secondary" onClick={shareProfile}>
                <Share2 aria-hidden /> แชร์โปรไฟล์
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant={sf?.following ? "secondary" : "primary"} loading={follow.pending} onClick={toggleFollow} disabled={blocked || preview}>
                {sf?.following ? (
                  <>
                    <UserCheck aria-hidden /> กำลังติดตาม
                  </>
                ) : (
                  <>
                    <BellPlus aria-hidden /> ติดตาม
                  </>
                )}
              </Button>
              <Button size="sm" variant="secondary" loading={openThread.pending} onClick={chat} disabled={blocked || preview}>
                <MessageCircle aria-hidden /> แชท
              </Button>
            </>
          )}
        </div>

        <Tabs key={firstTab} defaultValue={firstTab} className="mt-5">
          <TabsList className="gap-0.5 rounded-xl p-0.5 [&>button]:h-9 [&>button]:rounded-lg [&>button]:text-[13px]">
            {showItems ? <TabsTrigger value="items">สินค้า{items ? ` (${items.length})` : ""}</TabsTrigger> : null}
            {hasGigs || (isMe && tabParam === "services") ? <TabsTrigger value="services">บริการ{gigs ? ` (${gigs.length})` : ""}</TabsTrigger> : null}
            <TabsTrigger value="reviews">รีวิว{sf || reviews ? ` (${Math.max(sf?.reviewCount ?? 0, reviews?.length ?? 0)})` : ""}</TabsTrigger>
            <TabsTrigger value="about">ข้อมูล</TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="flex flex-col gap-3">
            {gigs?.length ? (
              <ul className="flex flex-col gap-3">
                {gigs.map((g) => (
                  <li key={g.id}>
                    <GigCard gig={g} compact />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                goose={null}
                title="ยังไม่มีบริการฟรีแลนซ์"
                description={isMe ? "เปิดรับงานตามฝีมือ เช่น ทำเว็บ ถ่ายรูป ติว — ทำออนไลน์หรือนัดเจอก็ได้" : "คนนี้ยังไม่ได้เปิดบริการฟรีแลนซ์"}
                action={
                  isMe ? (
                    <Button asChild>
                      <Link href="/ant/services/new">
                        <Plus aria-hidden /> เปิดบริการ
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            )}
            {isMe ? <p className="text-center text-xs text-ink-muted">ลูกค้าจะทักมาที่แชท แล้วคุณส่งใบเสนอราคาในแชทได้</p> : null}
          </TabsContent>

          <TabsContent value="items" className="flex flex-col gap-3">
            {!items ? (
              <ListSkeleton rows={2} />
            ) : items.length ? (
              <ShopSections items={items} seller={user} pinnedIds={sf?.pinnedIds ?? []} />
            ) : (
              <EmptyState
                goose={null}
                title={isMe ? "หน้าร้านยังว่างอยู่" : "ยังไม่มีของขาย"}
                description={isMe ? "เปิดร้านแล้วเพิ่มสินค้าชิ้นแรก ผู้ติดตามจะได้รับแจ้งเตือน" : "กดติดตามไว้ ลงของใหม่เมื่อไรจะแจ้งเตือน"}
                action={
                  isMe ? (
                    <Button asChild>
                      <Link href="/shop/new">
                        <Plus aria-hidden /> เปิดร้านขายของ
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            )}
            {sf?.shopId && preview ? (
              <div className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
                <ArtTile emoji="🏪" className="size-10 rounded-xl bg-orange-50" artClassName="size-7" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold text-ink">สั่งจากร้าน {sf.shopName}</span>
                  <span className="text-ink-muted">ลูกค้าใส่ตะกร้าแล้วนัดรับหรือให้คนรับงานส่ง</span>
                </span>
              </div>
            ) : sf?.shopId ? (
              <Link href={isMe ? "/shop/manage" : `/food/${sf.shopId}`} className="press flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
                <ArtTile emoji="🏪" className="size-10 rounded-xl bg-orange-50" artClassName="size-7" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold text-ink">{isMe ? `จัดการร้าน ${sf.shopName}` : `สั่งจากร้าน ${sf.shopName}`}</span>
                  <span className="text-ink-muted">{isMe ? "สินค้า สต็อก และออเดอร์" : "ใส่ตะกร้า เลือกนัดรับหรือให้คนรับงานส่ง"}</span>
                </span>
              </Link>
            ) : null}
            {/* จำลองร้านลงของใหม่ได้เฉพาะโปรไฟล์ของบัญชีตัวอย่าง (D-130 · B-07) */}
            {!owner && demoBots(user.id) ? (
              <div className="rounded-2xl border-2 border-dashed border-ink/20 p-3 text-sm">
                <p className="font-semibold text-ink-soft">เครื่องมือเดโม</p>
                <Button
                  size="sm"
                  variant="secondary"
                  className="mt-2 w-full"
                  loading={demoNew.pending}
                  onClick={async () => {
                    const res = await demoNew.mutate(user.id);
                    if (!res.ok) return;
                    toast(sf?.following ? `แจ้งเตือน: ${displayName} ลงของใหม่แล้ว` : "ลงของใหม่แล้ว — กดติดตามเพื่อรับแจ้งเตือนครั้งต่อไป", "success");
                  }}
                >
                  จำลอง: ร้านนี้ลงของใหม่
                </Button>
              </div>
            ) : null}
          </TabsContent>

          <TabsContent value="reviews" className="flex flex-col gap-3">
            <div className="flex items-center gap-4 rounded-[22px] bg-white p-4 shadow-soft">
              <div className="text-center">
                <p className="text-3xl font-bold text-ink">{sf?.reviewCount ? sf.rating.toFixed(1) : "–"}</p>
                <Stars value={sf?.rating ?? 0} />
                <p className="mt-0.5 text-xs text-ink-muted">{sf?.reviewCount ?? 0} รีวิว</p>
              </div>
              <div className="min-w-0 flex-1 text-sm text-ink-soft">
                {isMe ? (
                  <p>รีวิวจากลูกค้าและคนที่เคยทำงานกับคุณ</p>
                ) : (
                  <>
                    <p>{myReview ? "คุณรีวิวไปแล้ว แก้ไขได้" : "เคยซื้อขายหรือทำงานด้วยกัน? รีวิวได้เลย (เฉพาะคนที่เคยมีงานหรือแชทซื้อขายกัน)"}</p>
                    <Button size="sm" className="mt-2" onClick={() => (guest ? setGate(true) : setReviewOpen(true))} disabled={blocked || preview}>
                      <PencilLine aria-hidden /> {myReview ? "แก้รีวิวของฉัน" : "เขียนรีวิว"}
                    </Button>
                  </>
                )}
              </div>
            </div>
            {reviews && sf && sf.reviewCount > reviews.length ? (
              // คะแนนรวมนับทุกครั้งที่ให้ดาว · รายการด้านล่างคือรีวิวที่มีข้อความ (ตัวเลขสองที่จึงไม่เท่ากัน)
              <p className="px-1 text-xs text-ink-muted">{`ให้ดาวทั้งหมด ${sf.reviewCount} ครั้ง · แสดงรีวิวที่เขียนข้อความไว้ ${reviews.length} รายการ`}</p>
            ) : null}
            {reviews ? <ReviewFilter ratings={reviews.map((r) => r.rating)} value={starFilter} onChange={setStarFilter} /> : null}
            {!reviews ? (
              <ListSkeleton rows={2} />
            ) : reviews.length ? (
              <ul className="flex flex-col gap-2.5">
                {shownReviews.map((r) => (
                  <ReviewItem key={r.id} review={r} from={users?.find((u) => u.id === r.fromId)} />
                ))}
                {shownReviews.length === 0 ? <li className="py-4 text-center text-sm text-ink-muted">{`ยังไม่มีรีวิว ${starFilter} ดาว`}</li> : null}
              </ul>
            ) : (
              <p className="py-4 text-center text-sm text-ink-muted">ยังไม่มีรีวิว</p>
            )}
          </TabsContent>

          <TabsContent value="about" className="flex flex-col gap-3">
            <dl className="flex flex-col divide-y divide-ink/8 rounded-[22px] bg-white px-4 shadow-soft">
              <InfoRow label="คณะ" value={`${user.faculty}${user.year ? ` ปี ${user.year}` : ""}`} />
              <InfoRow label="เข้าร่วมเมื่อ" value={shortDate(user.joinedAt)} />
              <InfoRow label="ยืนยันตัวตน" value={user.verified ? "บัญชี มจธ. แล้ว" : "ยังไม่ยืนยัน"} />
              <InfoRow label="งานรับหิ้ว" value={`ส่งแล้ว ${user.antJobsDone} งาน`} />
            </dl>
            {!owner ? (
              <div className="grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={() => router.push(`/report?target=user:${user.id}`)}>
                  <Flag aria-hidden /> รายงาน
                </Button>
                {blocked ? (
                  <Button
                    variant="secondary"
                    loading={unblock.pending}
                    onClick={async () => {
                      if ((await unblock.mutate(user.id)).ok) toast("ปลดบล็อกแล้ว", "info");
                    }}
                  >
                    ปลดบล็อก
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setBlockOpen(true)}>
                    <Ban aria-hidden /> บล็อก
                  </Button>
                )}
              </div>
            ) : null}
          </TabsContent>
        </Tabs>
      </div>

      {!owner && sf ? <ReviewSheet open={reviewOpen} onOpenChange={setReviewOpen} user={user} storefront={sf} previous={myReview} /> : null}
      <GateSheet need="request" open={gate} onOpenChange={setGate} />

      <Dialog open={blockOpen} onOpenChange={setBlockOpen}>
        <DialogContent>
          <DialogTitle>บล็อก {user.name}?</DialogTitle>
          <DialogDescription>จะไม่เห็นงาน แชท และประกาศของกันและกันอีก ปลดบล็อกได้ที่หน้าตั้งค่า</DialogDescription>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <DialogClose asChild>
              <Button variant="secondary">ยกเลิก</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={block.pending}
              onClick={async () => {
                const res = await block.mutate(user.id);
                setBlockOpen(false);
                if (res.ok) toast(`บล็อก${user.name}แล้ว`, "success");
              }}
            >
              บล็อก
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** ตัวเลขบนหัวโปรไฟล์ (เลขบน ชื่อล่าง แบบ IG) · มี href = แตะดูรายชื่อได้ (เฉพาะโปรไฟล์ของฉัน) */
function ProfileStat({ value, label, href }: { value: React.ReactNode; label: string; href?: string }) {
  const body = (
    <>
      {/* dt ก่อน dd ตามความหมาย · flex-col-reverse ให้ตัวเลขอยู่บน */}
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="text-lg font-bold leading-tight text-ink">{value}</dd>
    </>
  );
  return href ? (
    <Link href={href} className="press flex flex-col-reverse rounded-xl py-0.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
      {body}
    </Link>
  ) : (
    <div className="flex flex-col-reverse py-0.5">{body}</div>
  );
}

/** สินค้าในร้านแยกตามหมวดย่อยที่ร้านมี: เลือกหมวดจากชิป หรือดูทั้งหมดแบบเป็นกลุ่ม */
/** รายการสินค้าในร้าน: เรียงรายการเดียว ไม่แยกหมวด (ปักหมุดขึ้นก่อน) */
function ShopSections({ items, seller, pinnedIds }: { items: MarketItem[]; seller: UserSummary; pinnedIds: string[] }) {
  const sorted = useMemo(() => [...items].sort((a, b) => Number(pinnedIds.includes(b.id)) - Number(pinnedIds.includes(a.id))), [items, pinnedIds]);
  return (
    <div className="flex flex-col gap-2.5">
      {sorted.map((item) => (
        <ProductCard key={item.id} item={item} seller={seller} highlightNew={false} compact hideSeller />
      ))}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

function Stars({ value }: { value: number }) {
  return (
    <span className="inline-flex" aria-label={`${value.toFixed(1)} ดาว จาก 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <StarGlyph key={n} on={n <= Math.round(value)} className="text-[12px]" />
      ))}
    </span>
  );
}

function ReviewItem({ review: r, from }: { review: ProfileReview; from?: UserSummary }) {
  return (
    <li className="flex gap-3 rounded-[20px] bg-white p-3 shadow-soft">
      {from ? <Avatar name={from.name} tone={from.tone} src={from.avatar} size="sm" /> : <Avatar name="?" size="sm" />}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-semibold text-ink">{from?.name ?? "ผู้ใช้"}</span>
          <Stars value={r.rating} />
          {r.verified ? (
            <Badge tone="grass" size="sm">
              <Check aria-hidden /> เคยซื้อ/ทำงานด้วยกัน
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-ink" translate="no">
          {r.comment}
        </p>
        {r.tags.length ? (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {r.tags.map((t) => (
              <span key={t} className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-700">
                {t}
              </span>
            ))}
          </div>
        ) : null}
        <p className="mt-1 text-xs text-ink-muted">
          {r.source === "task" ? "รีวิวหลังจบงานฝาก · " : ""}
          {timeAgo(r.at)}
        </p>
      </div>
    </li>
  );
}

function ReviewSheet({
  open,
  onOpenChange,
  user,
  storefront,
  previous,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  user: UserSummary;
  storefront: StorefrontView;
  previous?: ProfileReview;
}) {
  const [rating, setRating] = useState(previous?.rating ?? 5);
  const [comment, setComment] = useState(previous?.comment ?? "");
  const [tags, setTags] = useState<string[]>(previous?.tags ?? []);
  const submit = useMutation(data.submitProfileReview);
  const name = storefront.shopName ? `${user.name} · ร้าน ${storefront.shopName}` : user.name;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetTitle>รีวิว {name}</SheetTitle>
        <SheetDescription>ชมหรือบอกประสบการณ์จริง · คนละ 1 รีวิว แก้ได้ภายหลัง · คัดกรองคำหยาบอัตโนมัติ</SheetDescription>
        <form
          className="flex flex-col gap-4 py-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!(await submit.mutate(user.id, { rating, comment, tags })).ok) return;
            toast("ส่งรีวิวแล้ว ขอบคุณที่ช่วยรีวิว", "success");
            onOpenChange(false);
          }}
        >
          <div role="radiogroup" aria-label="ให้ดาว" className="flex justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={`${n} ดาว`}
                onClick={() => setRating(n)}
                className="press grid size-12 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
              >
                <StarGlyph on={n <= rating} className="text-[30px] transition-all" />
              </button>
            ))}
          </div>
          <div role="group" aria-label="แท็กสั้น ๆ" className="flex flex-wrap gap-2">
            {REVIEW_TAGS.map((t) => (
              <Chip key={t} selected={tags.includes(t)} onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : x.length >= 4 ? x : [...x, t]))}>
                {t}
              </Chip>
            ))}
          </div>
          <Field label="รีวิว" htmlFor="pr-comment" hint="เช่น ของอร่อย แพ็กดี นัดรับตรงเวลา">
            <Textarea id="pr-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} />
          </Field>
          <Button type="submit" size="lg" loading={submit.pending} disabled={comment.trim().length < 4}>
            ส่งรีวิว
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/* ================================================================== */
/* U4 จัดหน้าร้านของฉัน                                                   */
/* ================================================================== */

export function StorefrontEditScreen() {
  const router = useRouter();
  const { data: me } = useQuery("me", () => data.getMe());
  const meId = me?.id;
  const { data: sf } = useQuery(meId ? `storefront:${meId}` : null, () => data.getStorefront(meId ?? ""));
  const { data: items } = useQuery(meId ? `market:seller:${meId}` : null, () => data.listMarketItems({ sellerId: meId, sort: "popular" }));
  if (!me || !sf) return <PageSkeleton />;
  return <StorefrontEditor key={sf.updatedAt ?? "new"} me={me} sf={sf} items={items ?? []} onDone={() => router.push(`/users/${me.id}`)} />;
}

function StorefrontEditor({ me, sf, items, onDone }: { me: UserSummary & { bio?: string }; sf: StorefrontView; items: MarketItem[]; onDone: () => void }) {
  const [theme, setTheme] = useState<BannerTheme>(sf.theme);
  const [image, setImage] = useState<string | undefined>(sf.bannerImage);
  const [headline, setHeadline] = useState(sf.headline);
  const [bio, setBio] = useState(me.bio ?? "");
  const [pinned, setPinned] = useState<string[]>(sf.pinnedIds);
  const [sections, setSections] = useState<Record<string, string>>(sf.sections ?? {});
  const [avatar, setAvatar] = useState<string | undefined>(me.avatar);
  const [name, setName] = useState(me.name);
  const [username, setUsername] = useState(me.username ?? "");
  // คณะ/ชั้นปี (D-129): คน มจธ. เลือกจากรายการ · บุคคลทั่วไปแก้คำบอกสั้น ๆ
  const { caps } = useCapabilities();
  const parsed = parseFaculty(me.faculty, me.year);
  const [faculty, setFaculty] = useState(parsed.faculty);
  const [level, setLevel] = useState<StudyLevel>(parsed.level);
  const [note, setNote] = useState(outsiderNote(me.faculty));
  const saveFaculty = useMutation(data.setMyFaculty);
  const facultyInList = (KMUTT_FACULTIES as readonly string[]).includes(faculty);
  const [bgOpen, setBgOpen] = useState(false);
  const [triedName, setTriedName] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const save = useMutation(data.updateStorefront);
  const saveAvatar = useMutation(data.setMyAvatar);
  const saveName = useMutation(data.setMyName);
  const saveUsername = useMutation(data.setMyUsername);
  const cleanName = name.trim().replace(/\s+/g, " ");
  const cleanUser = username.trim().replace(/^@/, "").toLowerCase();
  const userError = cleanUser && !/^[a-z][a-z0-9_.]{2,19}$/.test(cleanUser) ? "3–20 ตัว ใช้ a-z ตัวเลข _ . และขึ้นต้นด้วยตัวอักษร" : undefined;
  const nameError = cleanName.length < 2 || cleanName.length > 30 ? "ชื่อที่แสดง 2–30 ตัวอักษร (ชื่อเล่นก็ได้)" : undefined;

  const togglePin = (id: string) =>
    setPinned((p) => {
      if (p.includes(id)) return p.filter((x) => x !== id);
      if (p.length >= 3) {
        toast("ปักหมุดได้สูงสุด 3 ชิ้น", "info");
        return p;
      }
      return [...p, id];
    });

  const submit = async () => {
    setTriedName(true);
    if (nameError) {
      toast(nameError, "error");
      document.getElementById("sf-name")?.focus();
      return;
    }
    if (userError) {
      toast(userError, "error");
      document.getElementById("sf-username")?.focus();
      return;
    }
    if (cleanName !== me.name && !(await saveName.mutate(cleanName)).ok) return;
    if (cleanUser !== (me.username ?? "") && !(await saveUsername.mutate(cleanUser)).ok) return;
    if (caps.isKmutt) {
      const next = joinFaculty(faculty, level);
      if ((next.faculty !== me.faculty || (next.year ?? undefined) !== (me.year ?? undefined)) && !(await saveFaculty.mutate(next.faculty, next.year)).ok) return;
    } else {
      const next = note.trim() ? `${OUTSIDER_PREFIX} · ${note.trim()}` : OUTSIDER_PREFIX;
      if (next !== me.faculty && !(await saveFaculty.mutate(next, null)).ok) return;
    }
    if (avatar !== me.avatar && !(await saveAvatar.mutate(avatar ?? null)).ok) return;
    const res = await save.mutate({ theme, bannerImage: image ?? null, headline, pinnedIds: pinned, bio, sections });
    if (!res.ok) return;
    toast("บันทึกโปรไฟล์แล้ว", "success");
    onDone();
  };

  return (
    <>
      <TopBar title="แก้ไขโปรไฟล์" subtitle="ชื่อ · คณะ · รูป · แบนเนอร์ · ข้อความ · สินค้าแนะนำ" backHref="/profile" />
      <Sheet open={bgOpen} onOpenChange={setBgOpen}>
        <SheetContent>
          <SheetTitle>พื้นหลังแบนเนอร์</SheetTitle>
          <SheetDescription>เลือกสีสำเร็จรูป หรืออัปโหลดรูปของคุณเอง</SheetDescription>
          <div className="flex max-h-[62vh] flex-col gap-4 overflow-y-auto py-3">
            <div role="radiogroup" aria-label="ธีมแบนเนอร์" className="grid grid-cols-3 gap-3">
              {(Object.keys(BANNER_THEMES) as BannerTheme[]).map((k) => {
                const on = theme === k && !image;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`ธีม${BANNER_THEMES[k].label}`}
                    onClick={() => {
                      setTheme(k);
                      setImage(undefined);
                    }}
                    className={cn(
                      "press flex flex-col items-center gap-1.5 rounded-2xl p-1.5 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                      on ? "bg-orange-100 ring-2 ring-orange-500" : "bg-white shadow-soft",
                    )}
                  >
                    <span className={cn("grid h-14 w-full place-items-center rounded-xl", BANNER_THEMES[k].bg)}>
                      {on ? <Check className="size-5 text-white drop-shadow" strokeWidth={3} aria-hidden /> : null}
                    </span>
                    <span className="text-xs font-semibold text-ink">{BANNER_THEMES[k].label}</span>
                  </button>
                );
              })}
            </div>
            <input
              ref={fileRef}
              id="sf-upload"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  setImage(await fileToBanner(file));
                } catch (err) {
                  toast(err instanceof Error ? err.message : "อัปโหลดรูปไม่ได้", "error");
                }
              }}
            />
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={() => fileRef.current?.click()}>
                <ImagePlus aria-hidden /> {image ? "เปลี่ยนรูปแบนเนอร์" : "อัปโหลดรูปของคุณ"}
              </Button>
              {image ? <IconButton aria-label="ลบรูปแบนเนอร์" variant="secondary" icon={<Trash2 />} onClick={() => setImage(undefined)} /> : null}
            </div>
            <p className="text-xs text-ink-muted">แนะนำรูปแนวนอน · รูปต้องไม่ละเมิดลิขสิทธิ์และไม่ผิดกฎของแอป</p>
          </div>
          <Button onClick={() => setBgOpen(false)} className="w-full">
            เสร็จแล้ว
          </Button>
        </SheetContent>
      </Sheet>
      <div className="flex flex-col gap-6 pb-action">
        <div>
          <div className="relative">
            <StorefrontBanner theme={theme} image={image} headline={headline} />
            <button
              type="button"
              onClick={() => setBgOpen(true)}
              aria-haspopup="dialog"
              className="press absolute left-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-sm font-semibold text-ink shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
            >
              <Palette className="size-4" aria-hidden /> เปลี่ยนพื้นหลัง
            </button>
          </div>
          <div className="-mt-10 flex items-end gap-3 px-4">
            <span className="rounded-full bg-cream p-1">
              <Avatar name={me.name} tone={me.tone} src={avatar} size="lg" verified={me.verified} />
            </span>
            <p className="min-w-0 pb-2">
              <span className="block truncate font-semibold text-ink">{cleanName || me.name}</span>
              {cleanUser && !userError ? <span className="block truncate text-sm text-ink-muted">@{cleanUser}</span> : null}
              {sf.shopName ? <span className="block truncate text-sm text-orange-700">ร้าน {sf.shopName}</span> : null}
            </p>
          </div>
          <p className="px-4 pt-1 text-xs text-ink-muted">ตัวอย่างหน้าร้าน (อัปเดตทันทีเมื่อแก้)</p>
        </div>

        <section aria-labelledby="sf-name-title" className="flex flex-col gap-3 px-4">
          <h2 id="sf-name-title" className="text-lg font-semibold">
            ชื่อ ชื่อผู้ใช้ และคณะ
          </h2>
          <Field label="ชื่อหลัก" htmlFor="sf-name" error={triedName ? nameError : undefined} hint="ชื่อที่คนอื่นเห็น ชื่อเล่นก็ได้ · แสดงในแชท รีวิว และหน้าโปรไฟล์">
            <Input id="sf-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} autoComplete="nickname" aria-invalid={Boolean(triedName && nameError)} />
          </Field>
          <Field label="ชื่อผู้ใช้ (username)" htmlFor="sf-username" optional error={userError} hint="ใช้ค้นหาและแท็กคุณ · a-z ตัวเลข _ . 3–20 ตัว · ไม่ซ้ำกับคนอื่น">
            <div className="relative">
              <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-ink-muted">
                @
              </span>
              <Input
                id="sf-username"
                value={username}
                onChange={(e) =>
                  setUsername(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9_.@]/g, "")
                      .slice(0, 21),
                  )
                }
                maxLength={21}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="เช่น fah.kmutt"
                aria-invalid={Boolean(userError)}
                className="pl-9"
              />
            </div>
          </Field>
          {caps.isKmutt ? (
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="คณะ" htmlFor="sf-faculty">
                <Select id="sf-faculty" value={faculty} onChange={(e) => setFaculty(e.target.value)}>
                  {!facultyInList ? <option value={faculty}>{faculty || "เลือกคณะ"}</option> : null}
                  {KMUTT_FACULTIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="ชั้นปี" htmlFor="sf-level">
                <Select id="sf-level" value={level} onChange={(e) => setLevel(e.target.value as StudyLevel)}>
                  {STUDY_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          ) : (
            <Field label="แนะนำสั้น ๆ" htmlFor="sf-note" optional hint={`แสดงต่อจาก “${OUTSIDER_PREFIX} ·” เช่น เจ้าของร้านกาแฟ`}>
              <Input id="sf-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={40} placeholder="เช่น เจ้าของร้านกาแฟ" />
            </Field>
          )}
        </section>

        <section aria-labelledby="sf-avatar" className="flex flex-col gap-3 px-4">
          <div>
            <h2 id="sf-avatar" className="text-lg font-semibold">
              รูปโปรไฟล์
            </h2>
            <p className="text-sm text-ink-muted">แสดงทุกที่: หน้าแรก แชท รีวิว หน้าร้าน · อัปโหลดรูปของคุณ หรือเลือกหน้าห่าน</p>
          </div>
          <div className="flex items-center gap-3">
            <Avatar name={me.name} tone={me.tone} src={avatar} size="xl" />
            <div className="flex flex-1 flex-col gap-2">
              <input
                ref={avatarRef}
                id="sf-avatar-upload"
                aria-label="อัปโหลดรูปโปรไฟล์"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!file.type.startsWith("image/")) return toast("เลือกไฟล์รูปภาพเท่านั้น", "error");
                  if (file.size > 12 * 1024 * 1024) return toast("รูปใหญ่เกิน 12MB", "error");
                  setCropFile(file); // เปิดหน้าจัดรูปให้พอดีวงกลมก่อนบันทึก (D-112)
                }}
              />
              <Button variant="secondary" size="sm" onClick={() => avatarRef.current?.click()}>
                <ImagePlus aria-hidden /> {avatar && !avatar.startsWith("preset:") ? "เปลี่ยนรูป" : "อัปโหลดรูปของฉัน"}
              </Button>
              {avatar ? (
                <Button variant="ghost" size="sm" onClick={() => setAvatar(undefined)}>
                  ใช้ตัวอักษรย่อแทน
                </Button>
              ) : null}
            </div>
          </div>
          <AvatarCropper
            file={cropFile}
            onCancel={() => setCropFile(null)}
            onDone={(url) => {
              setAvatar(url);
              setCropFile(null);
            }}
          />
          <div role="radiogroup" aria-label="หน้าห่านสำเร็จรูป" className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
            {AVATAR_PRESETS.map((p) => {
              const value = `preset:${p.key}`;
              const on = avatar === value;
              return (
                <button
                  key={p.key}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={p.label}
                  onClick={() => setAvatar(value)}
                  className={cn(
                    "press size-14 shrink-0 overflow-hidden rounded-full border-2 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                    on ? "border-orange-500 ring-2 ring-orange-500/30" : "border-transparent shadow-soft",
                  )}
                >
                  <GooseFace preset={p.key} className="size-full" />
                </button>
              );
            })}
          </div>
          <p className="text-xs text-ink-muted">ใช้รูปตัวเองหรือรูปที่มีสิทธิ์ใช้ · ห้ามรูปคนอื่นหรือรูปไม่เหมาะสม</p>
        </section>

        <section aria-labelledby="sf-banner" className="flex flex-col gap-3 px-4">
          <h2 id="sf-banner" className="text-lg font-semibold">
            แบนเนอร์หลังรูปโปรไฟล์
          </h2>
          <Button variant="secondary" onClick={() => setBgOpen(true)}>
            <Palette aria-hidden /> เปลี่ยนพื้นหลังแบนเนอร์
          </Button>
          <Field label="ข้อความบนแบนเนอร์" htmlFor="sf-headline" optional hint={`${headline.length}/40 · เช่น “คุกกี้โฮมเมด อบสดทุกเช้า”`}>
            <Input id="sf-headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={40} />
          </Field>
          <Field label="แนะนำตัว / ร้าน" htmlFor="sf-bio" optional hint={`${bio.length}/160`}>
            <Textarea id="sf-bio" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={160} className="min-h-20" />
          </Field>
        </section>

        <section aria-labelledby="sf-pins" className="flex flex-col gap-3 px-4">
          <div>
            <h2 id="sf-pins" className="text-lg font-semibold">
              สินค้าแนะนำ ({pinned.length}/3)
            </h2>
            <p className="text-sm text-ink-muted">ปักหมุดของเด่นไว้บนสุดของหน้าร้าน</p>
          </div>
          {items.length ? (
            <ul className="flex flex-col gap-2">
              {items.map((item) => {
                const on = pinned.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      onClick={() => togglePin(item.id)}
                      className={cn(
                        "press flex w-full items-center gap-3 rounded-2xl border-2 bg-white p-2.5 text-left outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                        on ? "border-orange-500" : "border-transparent shadow-soft",
                      )}
                    >
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-50">
                        <ProductArt photo={item.photo} category={item.category} className={item.photo ? "size-12 rounded-xl" : "size-10"} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-ink">{item.title}</span>
                        <span className="text-sm text-ink-muted">
                          {baht(item.price)} · ขายแล้ว {item.soldCount}
                        </span>
                      </span>
                      <span className={cn("grid size-7 place-items-center rounded-full border-2", on ? "border-orange-500 bg-orange-500 text-ink" : "border-ink/20")}>
                        {on ? <Pin className="size-4" aria-hidden /> : null}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-center shadow-soft">
              <p className="text-sm text-ink-muted">ยังไม่มีสินค้า เปิดร้านและเพิ่มสินค้าก่อนแล้วค่อยปักหมุด</p>
              <Button asChild size="sm">
                <Link href="/shop/new">
                  <Plus aria-hidden /> เปิดร้านขายของ
                </Link>
              </Button>
            </div>
          )}
        </section>

        {items.length ? <SectionEditor items={items} saved={sf.sections ?? {}} value={sections} onChange={setSections} /> : null}

        <Link href="/profile/followers" className="press mx-4 flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
          <span className="grid size-10 place-items-center rounded-xl bg-orange-100 text-orange-700">
            <Users className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">ฐานลูกค้า · ผู้ติดตาม {sf.followers} คน</span>
            <span className="text-sm text-ink-muted">ลงของใหม่เมื่อไร ผู้ติดตามได้แจ้งเตือนทันที</span>
          </span>
        </Link>
      </div>
      <StickyAction>
        <Button size="lg" className="w-full" onClick={submit} loading={save.pending || saveAvatar.pending || saveName.pending}>
          บันทึกโปรไฟล์
        </Button>
      </StickyAction>
    </>
  );
}

/** ตั้งหมวดย่อยให้สินค้าแต่ละชิ้น (พิมพ์ใหม่หรือเลือกหมวดที่มี) — ว่าง = หมวดอัตโนมัติ */
function SectionEditor({ items, saved, value, onChange }: { items: MarketItem[]; saved: Record<string, string>; value: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  // หมวดอัตโนมัติ = หมวดตอนนี้ ถ้ายังไม่เคยตั้งเอง
  const auto = (item: MarketItem) => (saved[item.id] ? null : item.section);
  const resolved = (item: MarketItem) => value[item.id]?.trim() || auto(item) || "อื่น ๆ";
  const names = [...new Set(items.map(resolved))];
  return (
    <section aria-labelledby="sf-sections" className="flex flex-col gap-3 px-4">
      <div>
        <h2 id="sf-sections" className="text-lg font-semibold">
          หมวดหมู่ในร้าน
        </h2>
        <p className="text-sm text-ink-muted">จัดสินค้าเป็นหมวดย่อย ลูกค้าเลือกดูง่าย · เว้นว่าง = ใช้หมวดอัตโนมัติ · สูงสุด 8 หมวด</p>
      </div>
      <div className="flex flex-wrap gap-1.5" aria-label="หมวดที่ลูกค้าจะเห็น">
        {names.map((n) => (
          <span key={n} className="rounded-full bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700">
            {n} · {items.filter((i) => resolved(i) === n).length}
          </span>
        ))}
      </div>
      <datalist id="sf-section-names">
        {names.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-soft">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-orange-50">
              <ProductArt photo={item.photo} category={item.category} className={item.photo ? "size-12 rounded-xl" : "size-10"} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-ink">{item.title}</span>
              <label htmlFor={`sec-${item.id}`} className="sr-only">
                หมวดของ {item.title}
              </label>
              <input
                id={`sec-${item.id}`}
                list="sf-section-names"
                value={value[item.id] ?? ""}
                onChange={(e) => onChange({ ...value, [item.id]: e.target.value })}
                placeholder={auto(item) ?? "หมวดอัตโนมัติ"}
                maxLength={20}
                autoComplete="off"
                className="mt-1 h-10 w-full rounded-xl border border-ink/12 bg-cream px-3 text-sm outline-none placeholder:text-ink-muted focus-visible:border-orange-500 focus-visible:ring-4 focus-visible:ring-orange-500/20"
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ================================================================== */
/* U5 ฐานลูกค้า (ผู้ติดตามของฉัน) + ร้านที่ฉันติดตาม                         */
/* ================================================================== */

export function FollowersScreen() {
  const tabParam = useSearchParams().get("tab");
  const { data: followers, loading } = useQuery("my-followers", () => data.listMyFollowers());
  const { data: following } = useQuery("my-following", () => data.listFollowing());
  const { data: me } = useQuery("me", () => data.getMe());
  const meId = me?.id;
  const { data: sf } = useQuery(meId ? `storefront:${meId}` : null, () => data.getStorefront(meId ?? ""));

  const list = (users: UserSummary[]) => (
    <ul className="flex flex-col gap-2">
      {users.map((u) => (
        <li key={u.id}>
          <Link href={`/users/${u.id}`} className="press flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
            <Avatar name={u.name} tone={u.tone} src={u.avatar} verified={u.verified} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-ink">{u.name}</span>
              <span className="block truncate text-xs text-ink-muted">{u.faculty}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <TopBar title="ฐานลูกค้า" subtitle={sf ? `ผู้ติดตาม ${sf.followers} คน` : undefined} backHref="/profile" />
      <Tabs defaultValue={tabParam === "following" ? "following" : "followers"} className="px-4 pb-10">
        <TabsList>
          <TabsTrigger value="followers">ผู้ติดตามฉัน</TabsTrigger>
          <TabsTrigger value="following">ร้านที่ฉันติดตาม</TabsTrigger>
        </TabsList>
        <TabsContent value="followers" className="flex flex-col gap-3">
          {sf && sf.baseFollowers ? <p className="text-sm text-ink-muted">รวมผู้ติดตามตัวอย่างอีก {sf.baseFollowers} คน (ข้อมูลเดโม)</p> : null}
          {loading && !followers ? <ListSkeleton rows={3} /> : followers?.length ? list(followers) : <EmptyState goose={null} title="ยังไม่มีผู้ติดตาม" description="ลงของน่าสนใจ แล้วชวนลูกค้ากดติดตามหน้าร้าน" />}
        </TabsContent>
        <TabsContent value="following">{following?.length ? list(following) : <EmptyState goose={null} title="ยังไม่ได้ติดตามใคร" description="กดติดตามร้านที่ชอบ จะได้รู้เมื่อมีของใหม่" />}</TabsContent>
      </Tabs>
    </>
  );
}
