"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import {
  Ban,
  BellPlus,
  Check,
  ChevronLeft,
  Flag,
  ImagePlus,
  MessageCircle,
  PencilLine,
  Pin,
  Plus,
  Star,
  Store,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { data, useMutation, useQuery, type BannerTheme, type MarketItem, type ProfileReview, type StorefrontView, type UserSummary } from "@/lib/data";
import { baht, shortDate, timeAgo } from "@/lib/format";
import { toast } from "@/lib/toast";
import { AVATAR_PRESETS, Avatar, GooseFace } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Heart, Sparkle, Star as StarDoodle } from "@/components/ui/doodles";
import { EmptyState } from "@/components/ui/empty-state";
import { KeepWords } from "@/components/ui/keep-words";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ProductArt } from "@/components/ui/market-art";
import { StickyAction } from "@/components/ui/mobile-frame";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ListSkeleton, PageSkeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TopBar } from "@/components/ui/top-bar";
import { ProductCard } from "@/features/market/market-cards";
import { cn } from "@/lib/utils";

/* ================================================================== */
/* แบนเนอร์หลังรูปโปรไฟล์                                                */
/* ================================================================== */

export const BANNER_THEMES: Record<BannerTheme, { label: string; bg: string; a: string; b: string }> = {
  orange: { label: "ส้มสด", bg: "bg-orange-500", a: "#ffa64d", b: "var(--color-orange-500)" },
  pink: { label: "ชมพูหวาน", bg: "bg-pink-400", a: "#ffa3cd", b: "var(--color-pink-400)" },
  sky: { label: "ฟ้าใส", bg: "bg-sky-300", a: "#bfe0f6", b: "var(--color-sky-300)" },
  mint: { label: "มิ้นต์", bg: "bg-mint-400", a: "#86e0c6", b: "var(--color-mint-400)" },
  grape: { label: "องุ่น", bg: "bg-grape-400", a: "#bba6ff", b: "var(--color-grape-400)" },
  sun: { label: "เหลืองแดด", bg: "bg-sun-400", a: "#ffd66b", b: "var(--color-sun-400)" },
};

export function StorefrontBanner({
  theme,
  image,
  headline,
  className,
  children,
}: {
  theme: BannerTheme;
  image?: string;
  headline?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const t = BANNER_THEMES[theme];
  return (
    <div className={cn("relative h-44 overflow-hidden", t.bg, className)}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- รูปที่ผู้ขายอัปโหลดเอง (data URL)
        <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div
            aria-hidden
            className="bg-checker absolute inset-0 opacity-60"
            style={{ "--checker-a": t.a, "--checker-b": t.b, "--checker-size": "36px" } as React.CSSProperties}
          />
          <Sparkle className="absolute left-[44%] top-5 size-7 animate-float" />
          <StarDoodle className="absolute right-8 top-6 size-6 animate-spin-slow" fill="var(--color-white)" />
          <Heart className="absolute left-[64%] top-14 size-5 animate-float [animation-delay:600ms]" />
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

/** ครอบรูปเป็นสี่เหลี่ยมจัตุรัสกลางภาพ 256px (JPEG) สำหรับรูปโปรไฟล์ */
async function fileToAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("เลือกไฟล์รูปภาพเท่านั้น");
  if (file.size > 12 * 1024 * 1024) throw new Error("รูปใหญ่เกิน 12MB");
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    canvas.getContext("2d")?.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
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

export function SellerProfileScreen() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { data: user, loading } = useQuery(`user:${id}`, () => data.getUser(id));
  const { data: sf } = useQuery(`storefront:${id}`, () => data.getStorefront(id));
  const { data: items } = useQuery(`market:seller:${id}`, () => data.listMarketItems({ sellerId: id, sort: "popular" }));
  const { data: reviews } = useQuery(`profile-reviews:${id}`, () => data.listProfileReviews(id));
  const { data: users } = useQuery("users", () => data.listUsers());
  const { data: session } = useQuery("session", () => data.getSession());
  const follow = useMutation(data.setFollow);
  const openThread = useMutation(data.openThread);
  const block = useMutation(data.blockUser);
  const unblock = useMutation(data.unblockUser);
  const demoNew = useMutation(data.demoSellerPostNew);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);

  if (loading && !user) return <PageSkeleton />;
  if (!user) return <EmptyState goose="error" title="ไม่พบผู้ใช้นี้" />;
  const isMe = sf?.isMe ?? session?.userId === user.id;
  const blocked = session?.blockedUserIds.includes(user.id);
  const pinned = (sf?.pinnedIds ?? []).map((pid) => items?.find((i) => i.id === pid)).filter((i): i is MarketItem => Boolean(i));
  const myReview = reviews?.find((r) => r.source === "profile" && r.fromId === session?.userId);
  const displayName = sf?.shopName ?? user.name;

  const toggleFollow = async () => {
    if (!sf) return;
    const next = !sf.following;
    if (!(await follow.mutate(user.id, next)).ok) return;
    toast(next ? `ติดตาม ${displayName} แล้ว — ลงของใหม่เมื่อไรจะแจ้งเตือน` : "เลิกติดตามแล้ว", next ? "success" : "info");
  };
  const chat = async () => {
    const res = await openThread.mutate({ userId: user.id, title: `คุยกับร้าน ${displayName}` });
    if (res.ok) router.push(`/chat/${res.value}`);
  };

  return (
    <div className="pb-10">
      <StorefrontBanner theme={sf?.theme ?? "orange"} image={sf?.bannerImage} headline={sf?.headline}>
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3">
          <IconButton
            aria-label="ย้อนกลับ"
            variant="secondary"
            size="icon-sm"
            icon={<ChevronLeft className="size-6" />}
            onClick={() => (window.history.length > 1 ? router.back() : router.push("/"))}
          />
          {isMe ? (
            <Button asChild size="sm" variant="secondary">
              <Link href="/profile/storefront">
                <PencilLine aria-hidden /> จัดหน้าร้าน
              </Link>
            </Button>
          ) : null}
        </div>
      </StorefrontBanner>

      <div className="relative px-4">
        <div className="-mt-12 flex items-end gap-3">
          <span className="rounded-full bg-cream p-1">
            <Avatar name={user.name} tone={user.tone} src={user.avatar} size="xl" verified={user.verified} />
          </span>
          <div className="min-w-0 flex-1 pb-2">
            <h1 className="truncate text-xl font-semibold leading-tight text-ink">{displayName}</h1>
            <p className="truncate text-sm text-ink-muted">
              {sf?.shopName ? `${user.name} · ` : ""}
              {user.faculty}
              {user.year ? ` ปี ${user.year}` : ""}
            </p>
          </div>
        </div>

        {user.bio ? <p className="mt-3 text-[15px] leading-relaxed text-ink">{user.bio}</p> : null}

        <dl className="mt-4 grid grid-cols-3 rounded-[22px] bg-white py-3 text-center shadow-soft">
          <div>
            <dt className="text-xs text-ink-muted">ผู้ติดตาม</dt>
            <dd className="text-lg font-bold text-ink">{sf?.followers ?? "–"}</dd>
          </div>
          <div className="border-x border-ink/8">
            <dt className="text-xs text-ink-muted">ขายแล้ว</dt>
            <dd className="text-lg font-bold text-ink">{sf ? `${sf.soldTotal} ชิ้น` : "–"}</dd>
          </div>
          <div>
            <dt className="text-xs text-ink-muted">{sf?.reviewCount ?? 0} รีวิว</dt>
            <dd className="inline-flex items-center gap-1 text-lg font-bold text-ink">
              <Star className="size-4 fill-sun-400 text-sun-700" aria-hidden />
              {sf?.reviewCount ? sf.rating.toFixed(1) : "ใหม่"}
            </dd>
          </div>
        </dl>

        <div className="mt-4 grid grid-cols-2 gap-3">
          {isMe ? (
            <>
              <Button asChild>
                <Link href="/profile/storefront">
                  <PencilLine aria-hidden /> จัดหน้าร้าน
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/profile/followers">
                  <Users aria-hidden /> ฐานลูกค้า {sf?.followers ?? ""}
                </Link>
              </Button>
            </>
          ) : (
            <>
              <Button variant={sf?.following ? "secondary" : "primary"} loading={follow.pending} onClick={toggleFollow} disabled={blocked}>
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
              <Button variant="secondary" loading={openThread.pending} onClick={chat} disabled={blocked}>
                <MessageCircle aria-hidden /> แชท
              </Button>
            </>
          )}
        </div>

        {pinned.length ? (
          <section aria-labelledby="sf-pinned" className="mt-6 flex flex-col gap-3">
            <h2 id="sf-pinned" className="flex items-center gap-1.5 text-lg font-semibold">
              <Pin className="size-4 fill-orange-500 text-orange-700" aria-hidden />
              สินค้าแนะนำ
            </h2>
            <ul className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-3">
              {pinned.map((item) => (
                <li key={item.id} className="w-40 shrink-0">
                  <ProductCard item={item} seller={user} highlightNew={false} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <Tabs defaultValue="items" className="mt-5">
          <TabsList>
            <TabsTrigger value="items">สินค้า{items ? ` (${items.length})` : ""}</TabsTrigger>
            <TabsTrigger value="reviews">รีวิว{reviews ? ` (${reviews.length})` : ""}</TabsTrigger>
            <TabsTrigger value="about">ข้อมูล</TabsTrigger>
          </TabsList>

          <TabsContent value="items" className="flex flex-col gap-3">
            {!items ? (
              <ListSkeleton rows={2} />
            ) : items.length ? (
              <ShopSections items={items} seller={user} />
            ) : (
              <EmptyState
                goose={null}
                title={isMe ? "หน้าร้านยังว่างอยู่" : "ยังไม่มีของขาย"}
                description={isMe ? "ลงขายของชิ้นแรก แล้วผู้ติดตามจะได้รับแจ้งเตือน" : "กดติดตามไว้ ลงของใหม่เมื่อไรจะแจ้งเตือน"}
                action={
                  isMe ? (
                    <Button asChild>
                      <Link href="/market/new">
                        <Plus aria-hidden /> ลงขายของ
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            )}
            {sf?.shopId ? (
              <Link href={`/food/${sf.shopId}`} className="press flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft">
                <span className="grid size-10 place-items-center rounded-xl bg-orange-100 text-orange-700">
                  <Store className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-semibold text-ink">สั่งจากร้าน {sf.shopName}</span>
                  <span className="text-ink-muted">ใส่ตะกร้า เลือกนัดรับหรือให้มดส่ง</span>
                </span>
              </Link>
            ) : null}
            {!isMe ? (
              <div className="rounded-2xl border-2 border-dashed border-line-strong p-3 text-sm">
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
                    <p>{myReview ? "คุณรีวิวไปแล้ว แก้ไขได้" : "เคยซื้อหรือทำงานด้วยกัน? ชมหรือรีวิวได้เลย"}</p>
                    <Button size="sm" className="mt-2" onClick={() => setReviewOpen(true)} disabled={blocked}>
                      <PencilLine aria-hidden /> {myReview ? "แก้รีวิวของฉัน" : "เขียนรีวิว"}
                    </Button>
                  </>
                )}
              </div>
            </div>
            {!reviews ? (
              <ListSkeleton rows={2} />
            ) : reviews.length ? (
              <ul className="flex flex-col gap-2.5">
                {reviews.map((r) => (
                  <ReviewItem key={r.id} review={r} from={users?.find((u) => u.id === r.fromId)} />
                ))}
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
            {!isMe ? (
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

      {!isMe && sf ? <ReviewSheet open={reviewOpen} onOpenChange={setReviewOpen} user={user} storefront={sf} previous={myReview} /> : null}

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

/** สินค้าในร้านแยกตามหมวดย่อยที่ร้านมี: เลือกหมวดจากชิป หรือดูทั้งหมดแบบเป็นกลุ่ม */
function ShopSections({ items, seller }: { items: MarketItem[]; seller: UserSummary }) {
  const [picked, setPicked] = useState("all");
  const groups = useMemo(() => {
    const map = new Map<string, MarketItem[]>();
    for (const item of items) map.set(item.section, [...(map.get(item.section) ?? []), item]);
    return [...map.entries()].map(([name, list]) => ({ name, items: list }));
  }, [items]);
  const active = groups.some((g) => g.name === picked) ? picked : "all";
  const shown = active === "all" ? groups : groups.filter((g) => g.name === active);
  const many = groups.length > 1;

  return (
    <div className="flex flex-col gap-5">
      {many ? (
        <div role="radiogroup" aria-label="หมวดหมู่ในร้าน" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-2 pt-1">
          <SectionPill selected={active === "all"} onClick={() => setPicked("all")} label="ทั้งหมด" count={items.length} />
          {groups.map((g) => (
            <SectionPill key={g.name} selected={active === g.name} onClick={() => setPicked(g.name)} label={g.name} count={g.items.length} />
          ))}
        </div>
      ) : null}
      {shown.map((g) => (
        <section key={g.name} aria-label={`หมวด ${g.name}`} className="flex flex-col gap-2.5">
          {many && active === "all" ? (
            <h3 className="flex items-baseline gap-2 text-base font-semibold text-ink">
              {g.name}
              <span className="text-sm font-normal text-ink-muted">{g.items.length} ชิ้น</span>
            </h3>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            {g.items.map((item) => (
              <ProductCard key={item.id} item={item} seller={seller} highlightNew={false} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function SectionPill({ selected, onClick, label, count }: { selected: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={cn(
        "press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border-2 px-4 text-sm outline-none transition-colors focus-visible:ring-4 focus-visible:ring-orange-500/30",
        selected ? "border-orange-500 bg-orange-50 font-semibold text-orange-700" : "border-transparent bg-white font-medium text-ink shadow-soft",
      )}
    >
      {label}
      <span className={cn("rounded-full px-1.5 text-xs", selected ? "bg-orange-500 text-ink" : "bg-cream-deep text-ink-muted")}>{count}</span>
    </button>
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
        <Star key={n} className={cn("size-3.5", n <= Math.round(value) ? "fill-sun-400 text-sun-700" : "text-ink/20")} aria-hidden />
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
        <p className="mt-1 text-sm text-ink">{r.comment}</p>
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
  const name = storefront.shopName ?? user.name;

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
                <Star className={cn("size-9 transition-colors", n <= rating ? "fill-sun-400 text-sun-700" : "text-ink/25")} aria-hidden />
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
  const fileRef = useRef<HTMLInputElement>(null);
  const avatarRef = useRef<HTMLInputElement>(null);
  const save = useMutation(data.updateStorefront);
  const saveAvatar = useMutation(data.setMyAvatar);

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
    if (avatar !== me.avatar && !(await saveAvatar.mutate(avatar ?? null)).ok) return;
    const res = await save.mutate({ theme, bannerImage: image ?? null, headline, pinnedIds: pinned, bio, sections });
    if (!res.ok) return;
    toast("บันทึกหน้าร้านแล้ว", "success");
    onDone();
  };

  return (
    <>
      <TopBar title="จัดหน้าร้านของฉัน" subtitle="แบนเนอร์ · ข้อความ · สินค้าแนะนำ" backHref={`/users/${me.id}`} />
      <div className="flex flex-col gap-6 pb-action">
        <div>
          <StorefrontBanner theme={theme} image={image} headline={headline} />
          <div className="-mt-10 flex items-end gap-3 px-4">
            <span className="rounded-full bg-cream p-1">
              <Avatar name={me.name} tone={me.tone} src={avatar} size="lg" verified={me.verified} />
            </span>
            <p className="pb-2 font-semibold text-ink">{sf.shopName ?? me.name}</p>
          </div>
          <p className="px-4 pt-1 text-xs text-ink-muted">ตัวอย่างหน้าร้าน (อัปเดตทันทีเมื่อแก้)</p>
        </div>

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
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  try {
                    setAvatar(await fileToAvatar(file));
                  } catch (err) {
                    toast(err instanceof Error ? err.message : "อัปโหลดรูปไม่ได้", "error");
                  }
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
          <div role="radiogroup" aria-label="ธีมแบนเนอร์" className="flex flex-wrap gap-3">
            {(Object.keys(BANNER_THEMES) as BannerTheme[]).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={theme === k && !image}
                aria-label={`ธีม${BANNER_THEMES[k].label}`}
                onClick={() => {
                  setTheme(k);
                  setImage(undefined);
                }}
                className={cn(
                  "press grid size-12 place-items-center rounded-2xl border-2 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
                  BANNER_THEMES[k].bg,
                  theme === k && !image ? "border-ink" : "border-transparent",
                )}
              >
                {theme === k && !image ? <Check className="size-5 text-ink" strokeWidth={3} aria-hidden /> : null}
              </button>
            ))}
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
            {image ? (
              <IconButton aria-label="ลบรูปแบนเนอร์" variant="secondary" icon={<Trash2 />} onClick={() => setImage(undefined)} />
            ) : null}
          </div>
          <p className="text-xs text-ink-muted">แนะนำรูปแนวนอน · รูปต้องไม่ละเมิดลิขสิทธิ์และไม่ผิดกฎของแอป</p>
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
                        <ProductArt art={item.art} category={item.category} title={item.title} className="size-10" />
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
              <p className="text-sm text-ink-muted">ยังไม่มีสินค้า ลงขายก่อนแล้วค่อยปักหมุด</p>
              <Button asChild size="sm">
                <Link href="/market/new">
                  <Plus aria-hidden /> ลงขายของ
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
        <Button size="lg" className="w-full" onClick={submit} loading={save.pending || saveAvatar.pending}>
          บันทึกหน้าร้าน
        </Button>
      </StickyAction>
    </>
  );
}

/** ตั้งหมวดย่อยให้สินค้าแต่ละชิ้น (พิมพ์ใหม่หรือเลือกหมวดที่มี) — ว่าง = หมวดอัตโนมัติ */
function SectionEditor({
  items,
  saved,
  value,
  onChange,
}: {
  items: MarketItem[];
  saved: Record<string, string>;
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
}) {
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
              <ProductArt art={item.art} category={item.category} title={item.title} className="size-10" />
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
      <TopBar title="ฐานลูกค้า" subtitle={sf ? `ผู้ติดตาม ${sf.followers} คน` : undefined} backHref={meId ? `/users/${meId}` : "/profile"} />
      <Tabs defaultValue="followers" className="px-4 pb-10">
        <TabsList>
          <TabsTrigger value="followers">ผู้ติดตามฉัน</TabsTrigger>
          <TabsTrigger value="following">ร้านที่ฉันติดตาม</TabsTrigger>
        </TabsList>
        <TabsContent value="followers" className="flex flex-col gap-3">
          {sf && sf.baseFollowers ? <p className="text-sm text-ink-muted">รวมผู้ติดตามตัวอย่างอีก {sf.baseFollowers} คน (ข้อมูลเดโม)</p> : null}
          {loading && !followers ? <ListSkeleton rows={3} /> : followers?.length ? list(followers) : <EmptyState goose={null} title="ยังไม่มีผู้ติดตาม" description="ลงของน่าสนใจ แล้วชวนลูกค้ากดติดตามหน้าร้าน" />}
        </TabsContent>
        <TabsContent value="following">
          {following?.length ? list(following) : <EmptyState goose={null} title="ยังไม่ได้ติดตามใคร" description="กดติดตามร้านที่ชอบ จะได้รู้เมื่อมีของใหม่" />}
        </TabsContent>
      </Tabs>
    </>
  );
}
