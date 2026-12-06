"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Ban,
  Bike,
  Camera,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  MapPin,
  Palette,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smile,
  Star,
  Store,
  Users,
  type LucideIcon,
} from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { setPrefs, usePrefs } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { MyGoose, useMyGoose } from "@/components/goose/my-goose";
import { ModeSwitch, useCapabilities } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { TopBar } from "@/components/ui/top-bar";
import { cn } from "@/lib/utils";

function MenuRow({ href, icon: Icon, label, hint }: { href: string; icon: LucideIcon; label: string; hint?: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-2 outline-none hover:bg-cream/60">
        <span className="grid size-9 place-items-center rounded-full bg-cream-deep">
          <Icon className="size-5 text-ink" aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-ink">{label}</span>
          {hint ? <span className="text-sm text-ink-muted">{hint}</span> : null}
        </span>
        <ChevronRight className="size-5 text-ink-muted" aria-hidden />
      </Link>
    </li>
  );
}

/** สถานะยืนยันตัวตน + ทางลัดไปยืนยัน */
function VerificationCard() {
  const { caps } = useCapabilities();
  const done = caps.level === "verified";
  return (
    <Link href="/verify" className={cn("press flex items-center gap-3 rounded-2xl p-4 outline-none", done ? "bg-grass-100" : "bg-sun-100")}>
      <ShieldCheck className={cn("size-6 shrink-0", done ? "text-grass-700" : "text-sun-700")} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{caps.badge}</span>
        <span className="block text-sm text-ink-soft">
          {caps.next ?? (done ? (caps.isKmutt ? "ฝากงาน รับงาน และเปิดร้านได้" : "ฝากงานและสั่งของได้") : "รอผลตรวจเอกสาร")}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/** ห่านประจำตัว 2 สาย — แตะเพื่อดูเส้นทางกลายร่าง */
function MyGeeseCard() {
  const user = useMyGoose("user");
  const ant = useMyGoose("ant");
  return (
    <Link href="/goose" className="press block rounded-2xl border border-line bg-white p-4 shadow-card outline-none">
      <div className="flex items-center justify-between">
        <p className="font-semibold">ห่านของฉัน</p>
        <span className="flex items-center text-sm font-medium text-orange-700">
          ดูเส้นทางกลายร่าง
          <ChevronRight className="size-4" aria-hidden />
        </span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {[
          { g: user, track: "user" as const },
          { g: ant, track: "ant" as const },
        ].map(({ g, track }) => (
          <div key={track} className="flex flex-col items-center rounded-xl bg-cream px-2 pb-3 pt-1 text-center">
            <MyGoose track={track} size={104} allowMany />
            <p className="text-[11px] font-semibold text-orange-700">
              {g.meta.title} · Lv.{g.stage.level}
            </p>
            <p className="text-sm font-semibold leading-tight">{g.stage.name}</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.max(6, g.progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">{g.next ? `อีก ${g.remaining} งานกลายร่าง` : "ร่างสุดท้าย"}</p>
          </div>
        ))}
      </div>
    </Link>
  );
}

/** U1 โปรไฟล์ฉัน */
export function ProfileScreen() {
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: session } = useQuery("session", () => data.getSession());
  const { caps } = useCapabilities();

  if (!me || !session) return <PageSkeleton />;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4 px-4 pt-6">
        <Link href="/profile/storefront" aria-label="เปลี่ยนรูปโปรไฟล์" className="relative shrink-0 rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
          <Avatar name={me.name} tone={me.tone} src={me.avatar} size="lg" verified={me.verified} />
          <span aria-hidden className="absolute -left-1 -top-1 grid size-6 place-items-center rounded-full bg-white text-ink shadow-soft">
            <Camera className="size-3.5" />
          </span>
        </Link>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold leading-tight">{me.name}</h1>
          <p className="truncate text-sm text-ink-muted">
            {me.faculty}
            {me.year ? ` · ปี ${me.year}` : ""}
          </p>
        </div>
      </header>
      <div className="flex flex-col gap-6 px-4">
        <MyGeeseCard />
        <VerificationCard />
        {caps.isKmutt ? (
          <Section title="สลับโหมด">
            <ModeSwitch size="lg" />
            <p className="-mt-1 text-xs text-ink-muted">ฝากงาน = ให้คนอื่นช่วย · รับงาน = ช่วยคนอื่นและหาเงิน</p>
          </Section>
        ) : null}
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: "คะแนน", value: me.rating.toFixed(1), icon: Star },
            { label: "งานที่ฝาก", value: me.requestsDone, icon: Smile },
            { label: "งานที่หิ้ว", value: me.antJobsDone, icon: Bike },
          ].map((s) => (
            <Card key={s.label} className="flex flex-col items-center gap-0.5 p-3">
              <s.icon className="size-5 text-orange-700" aria-hidden />
              <span className="font-display text-xl font-bold">{s.value}</span>
              <span className="text-xs text-ink-muted">{s.label}</span>
            </Card>
          ))}
        </div>
        <Card>
          <ul className="divide-y divide-line">
            {caps.isKmutt ? <MenuRow href="/shop/manage" icon={Store} label="ร้านของฉัน" hint="เปิดร้าน · สินค้า · ออเดอร์" /> : null}
            <MenuRow href="/pickup-points" icon={MapPin} label="จุดนัดรับ" hint="ค่าเริ่มต้นสำหรับทุกงาน" />
            <MenuRow href={`/users/${me.id}`} icon={Star} label="หน้าโปรไฟล์ร้าน & รีวิว" hint="ที่คนอื่นเห็น · สินค้า · ผู้ติดตาม" />
            <MenuRow href="/profile/storefront" icon={Palette} label="จัดหน้าร้าน" hint="แบนเนอร์ · ข้อความ · สินค้าแนะนำ" />
            <MenuRow href="/profile/followers" icon={Users} label="ฐานลูกค้า" hint="ผู้ติดตาม · ร้านที่ฉันติดตาม" />
            <MenuRow href="/safety" icon={ShieldCheck} label="ศูนย์ความปลอดภัย" hint="SOS · กฎ · รายงาน" />
            <MenuRow href="/settings" icon={Settings} label="ตั้งค่า" />
          </ul>
        </Card>
        <p className="pb-2 text-center text-xs text-ink-muted">Waddle · โครงงานรายวิชา · ไม่มีการเก็บเงินจริง</p>
      </div>
    </div>
  );
}

/** U2 โปรไฟล์คนอื่น → หน้าโปรไฟล์ร้าน (features/profile/storefront.tsx) */
export { SellerProfileScreen as UserScreen } from "@/features/profile/storefront";

/** U3 ตั้งค่า */
export function SettingsScreen() {
  const router = useRouter();
  const { reduceMotion } = usePrefs();
  const [resetOpen, setResetOpen] = useState(false);
  const logout = useMutation(data.logout);
  const reset = useMutation(data.resetDemo);

  return (
    <>
      <TopBar title="ตั้งค่า" backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        <Card>
          <ul className="divide-y divide-line">
            <li className="flex min-h-16 items-center gap-3 px-4 py-3">
              <label htmlFor="set-motion" className="flex-1">
                <span className="block font-semibold">ลดการเคลื่อนไหว</span>
                <span className="text-sm text-ink-muted">ห่านและแอนิเมชันจะหยุดนิ่ง</span>
              </label>
              <Switch id="set-motion" checked={reduceMotion} onCheckedChange={(v) => setPrefs({ reduceMotion: v })} />
            </li>
            <li className="flex min-h-16 items-center gap-3 px-4 py-3">
              <span className="flex-1">
                <span className="block font-semibold">ภาษา</span>
                <span className="text-sm text-ink-muted">ไทย (ภาษาเดียวในเฟสนี้)</span>
              </span>
            </li>
            <li className="flex min-h-16 items-center gap-3 px-4 py-3">
              <span className="flex-1">
                <span className="block font-semibold">การแจ้งเตือนแบบพุช</span>
                <span className="text-sm text-ink-muted">เปิดใช้ได้ในเฟส 7</span>
              </span>
              <Switch checked={false} disabled aria-label="การแจ้งเตือนแบบพุช (ยังไม่เปิด)" />
            </li>
          </ul>
        </Card>
        <Card>
          <ul className="divide-y divide-line">
            <MenuRow href="/settings/blocked" icon={Ban} label="ผู้ใช้ที่บล็อก" />
            <MenuRow href="/safety" icon={ShieldCheck} label="กฎและความปลอดภัย" />
          </ul>
        </Card>
        {/* ลิงก์สำหรับทีม/TA ตอนเดโม — ย้ายมาไว้ในตั้งค่า ไม่ให้ผู้ใช้ทั่วไปเห็นในหน้า "ฉัน" */}
        <Section title="เครื่องมือทีมโครงงาน (เดโม)">
          <Card>
            <ul className="divide-y divide-line">
              <MenuRow href="/admin" icon={LayoutDashboard} label="หน้า Admin" hint="ข้อพิพาท · รายงาน · ผู้ใช้" />
              <MenuRow href="/admin/requests" icon={ShieldCheck} label="บันทึกการคัดกรองโพสต์" hint="ดูย้อนหลังว่าระบบบล็อกอะไรไปบ้าง" />
              <MenuRow href="/dev/design-system" icon={Palette} label="Design system" />
              <MenuRow href="/dev/goose" icon={Smile} label="ห่านน้อย: ท่าทาง · ชุด · ร่าง" />
            </ul>
          </Card>
        </Section>
        <div className="flex flex-col gap-3">
          <Button variant="secondary" onClick={() => setResetOpen(true)}>
            <RotateCcw aria-hidden /> เริ่มข้อมูลเดโมใหม่
          </Button>
          <ConfirmButton
            variant="ghost"
            title="ออกจากระบบ?"
            description="งานที่กำลังทำยังอยู่ครบ เข้าสู่ระบบใหม่ได้ทุกเมื่อ"
            confirmLabel="ออกจากระบบ"
            cancelLabel="อยู่ต่อ"
            onConfirm={async () => {
              if ((await logout.mutate()).ok) router.replace("/welcome");
            }}
          >
            <LogOut aria-hidden /> ออกจากระบบ
          </ConfirmButton>
        </div>
        <p className="text-center text-xs text-ink-muted">Waddle v1.1 · UI ล็อกหลังเฟส 5 · ข้อมูลเก็บในเครื่องนี้เท่านั้น</p>
      </div>
      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogTitle>เริ่มข้อมูลเดโมใหม่?</DialogTitle>
          <DialogDescription>งาน ตะกร้า แชท และประกาศที่สร้างในเครื่องนี้จะกลับเป็นข้อมูลตัวอย่างตั้งต้น</DialogDescription>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <DialogClose asChild>
              <Button variant="secondary">ยกเลิก</Button>
            </DialogClose>
            <Button
              variant="danger"
              loading={reset.pending}
              onClick={async () => {
                const res = await reset.mutate();
                setResetOpen(false);
                if (res.ok) {
                  toast("เริ่มข้อมูลเดโมใหม่แล้ว", "success");
                  router.push("/");
                }
              }}
            >
              เริ่มใหม่
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** U5 ผู้ใช้ที่บล็อก */
export function BlockedScreen() {
  const { data: session } = useQuery("session", () => data.getSession());
  const { data: users } = useQuery("users", () => data.listUsers());
  const unblock = useMutation(data.unblockUser);
  const blocked = users?.filter((u) => session?.blockedUserIds.includes(u.id)) ?? [];
  return (
    <>
      <TopBar title="ผู้ใช้ที่บล็อก" backHref="/settings" />
      <div className="px-4 pb-10">
        {blocked.length === 0 ? (
          <EmptyState goose="empty" title="ยังไม่ได้บล็อกใคร" description="บล็อกได้จากหน้างาน แชท หรือโปรไฟล์" />
        ) : (
          <ul className="flex flex-col gap-2">
            {blocked.map((u) => (
              <li key={u.id} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
                <Avatar name={u.name} tone={u.tone} src={u.avatar} size="sm" />
                <span className="flex-1 font-semibold">{u.name}</span>
                <Button size="sm" variant="secondary" onClick={() => unblock.mutate(u.id)}>
                  ปลดบล็อก
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
