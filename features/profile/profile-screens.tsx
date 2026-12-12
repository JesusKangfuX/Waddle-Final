"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Ban, BriefcaseBusiness, ChevronRight, ClipboardList, LayoutDashboard, LogOut, MapPin, Palette, ShieldCheck, Smile, Users, Wallet, type LucideIcon } from "lucide-react";
import { data, useMutation, useQuery } from "@/lib/data";
import { setPrefs, usePrefs, type Theme } from "@/lib/prefs";
import { LanguageToggle } from "@/components/ui/language-toggle";
import { keepThai } from "@/lib/thai";
import { ModeSwitch, useCapabilities, useRunnerMode } from "@/components/ui/access";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/field";
import { toast } from "@/lib/toast";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton, Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ResetDemoButton } from "@/components/ui/reset-demo";
import { TopBar } from "@/components/ui/top-bar";
import { MyGoose } from "@/components/goose/my-goose";
import { SellerProfileScreen } from "@/features/profile/storefront";
import { cn } from "@/lib/utils";
import { dataSourceMode } from "@/lib/supabase/env";

function MenuRow({ href, icon: Icon, label, hint, trailing }: { href: string; icon: LucideIcon; label: string; hint?: string; trailing?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-2 outline-none hover:bg-cream/60">
        <span className="grid size-9 place-items-center rounded-full bg-cream-deep">
          <Icon className="size-5 text-ink" aria-hidden />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-ink">{label}</span>
          {hint ? <span className="text-sm text-ink-muted">{keepThai(hint)}</span> : null}
        </span>
        {trailing}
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
        <span className="block text-sm text-ink-soft">{caps.next ?? (done ? (caps.isKmutt ? "ฝากงาน รับงาน และเปิดร้านได้" : "ฝากงานและสั่งของได้") : "รอผลตรวจเอกสาร")}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

function MenuCard({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title ? <h2 className="px-1 text-sm font-semibold text-ink-muted">{title}</h2> : null}
      <Card>
        <ul className="divide-y divide-ink/6">{children}</ul>
      </Card>
    </section>
  );
}

/**
 * U1 ฉัน = โปรไฟล์ของฉันแบบเดียวกับที่คนอื่นเห็น (D-066)
 * ปุ่มของเจ้าของมีแค่ แก้ไขโปรไฟล์ + ตั้งค่า · เมนูบัญชี งาน รายได้ ความปลอดภัย อยู่ในหน้าตั้งค่าทั้งหมด
 */
export function ProfileScreen() {
  const { data: me } = useQuery("me", () => data.getMe());
  if (!me) return <PageSkeleton />;
  return <SellerProfileScreen userId={me.id} own />;
}

/** U2 โปรไฟล์คนอื่น → หน้าโปรไฟล์ร้าน (features/profile/storefront.tsx) */
export { SellerProfileScreen as UserScreen };

/** ภาษา (D-110): ไทย | English — เลือกแล้วโหลดหน้าใหม่ */
function LanguageRow() {
  return (
    <li className="flex min-h-16 items-center gap-3 px-4 py-3">
      <span id="set-lang-label" className="min-w-0 flex-1">
        <span className="block font-semibold">ภาษา</span>
        <span className="text-sm text-ink-muted">เมนู ปุ่ม และข้อความในแอป</span>
      </span>
      <LanguageToggle labelledBy="set-lang-label" />
    </li>
  );
}

/** เบอร์มือถือ (B-68): ใส่เองได้ ยังไม่ยืนยันทาง SMS · อีกฝ่ายเห็นหลังชำระเงินเท่านั้น */
function PhoneRow({ phone }: { phone: string }) {
  const save = useMutation(data.setMyPhone);
  const [value, setValue] = useState(phone);
  const digits = value.replace(/\D/g, "");
  const changed = digits !== phone.replace(/\D/g, "");
  return (
    <li className="flex flex-col gap-2 px-4 py-3">
      <label htmlFor="set-phone" className="min-w-0">
        <span className="block font-semibold">เบอร์มือถือ</span>
        <span className="text-sm text-ink-muted">อีกฝ่ายเห็นหลังชำระเงินเท่านั้น · ยังไม่ได้ยืนยันทาง SMS</span>
      </label>
      <form
        className="flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(await save.mutate(digits)).ok) return;
          toast(digits ? "บันทึกเบอร์แล้ว" : "ลบเบอร์แล้ว", "success");
        }}
      >
        <Input
          id="set-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={12}
          placeholder="08x-xxx-xxxx"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary" disabled={!changed || save.pending}>
          บันทึก
        </Button>
      </form>
    </li>
  );
}

const THEMES: { key: Theme; label: string }[] = [
  { key: "system", label: "ตามเครื่อง" },
  { key: "light", label: "สว่าง" },
  { key: "dark", label: "มืด" },
];

/** ธีมสี: ตามเครื่อง | สว่าง | มืด — เปลี่ยนทันทีไม่ต้องโหลดหน้าใหม่ */
function ThemeRow() {
  const { theme } = usePrefs();
  return (
    <li className="flex min-h-16 flex-wrap items-center gap-3 px-4 py-3">
      <span id="set-theme-label" className="min-w-0 flex-1">
        <span className="block font-semibold">ธีม</span>
        <span className="text-sm text-ink-muted">โหมดสว่างหรือโหมดมืด</span>
      </span>
      <div role="radiogroup" aria-labelledby="set-theme-label" className="inline-flex shrink-0 rounded-full bg-cream-deep p-1">
        {THEMES.map((t) => (
          <button
            key={t.key}
            type="button"
            role="radio"
            aria-checked={theme === t.key}
            onClick={() => setPrefs({ theme: t.key })}
            className={cn("press h-9 rounded-full px-3 text-sm font-semibold transition-colors", theme === t.key ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>
    </li>
  );
}

/** U3 ตั้งค่า */
export function SettingsScreen() {
  const router = useRouter();
  const { reduceMotion } = usePrefs();
  const logout = useMutation(data.logout);
  const { data: me } = useQuery("me", () => data.getMe());
  const { data: tasks } = useQuery("my-tasks", () => data.listMyTasks());
  const { data: gigs } = useQuery(me ? `gigs:owner:${me.id}` : null, () => data.listGigs({ ownerId: me?.id }));
  const { caps, known, guest } = useCapabilities();
  const runnerMode = useRunnerMode();
  const activeTasks = tasks?.filter((t) => !["released", "cancelled", "expired"].includes(t.status)).length ?? 0;
  // ลิงก์ของทีมพัฒนา: เห็นเฉพาะตอนรันในเครื่อง (ไม่โผล่บนเว็บจริง/ตอนนำเสนอ)
  const showTeamLinks = process.env.NODE_ENV !== "production";

  return (
    <>
      <TopBar title="ตั้งค่า" backHref="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-10">
        {/* ระหว่างโหลดบัญชี: โชว์โครงการ์ดโปรไฟล์ + ปุ่มโหมด แทนหน้าที่เหมือนยังไม่เข้าสู่ระบบ (แล้วค่อยเด้งขึ้นมา) */}
        {!known && !guest ? (
          <div className="flex flex-col gap-5" aria-busy="true" aria-label="กำลังโหลดบัญชี">
            <Skeleton className="h-[72px] w-full rounded-2xl" />
            <Skeleton className="h-14 w-full rounded-2xl" />
          </div>
        ) : null}
        {me ? (
          <Card asChild interactive>
            <Link href="/profile" className="flex items-center gap-3 p-3">
              <Avatar name={me.name} tone={me.tone} src={me.avatar} verified={me.verified} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink">{me.name}</span>
                <span className="block truncate text-sm text-ink-muted">{me.email}</span>
              </span>
              <span className="text-sm font-semibold text-orange-700">ดูโปรไฟล์</span>
            </Link>
          </Card>
        ) : null}
        {/* ระหว่างโหลด caps เป็นแบบ guest → เคยกะพริบ "ยังไม่ได้เข้าสู่ระบบ" ทั้งที่ล็อกอินอยู่ */}
        {known && !caps.canRequest ? <VerificationCard /> : null}
        {caps.isKmutt ? (
          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-sm font-semibold text-ink-muted">โหมดใช้งาน</h2>
            <ModeSwitch size="lg" />
            <p className="px-1 text-xs text-ink-muted">จ้าง/ฝากงาน = หาคนช่วย · รับงาน = รับงานส่งของ หารายได้ · ร้านค้า = ขายของ รับออเดอร์ จัดการร้าน</p>
          </section>
        ) : null}

        <MenuCard title="ของฉัน">
          <MenuRow href="/tasks" icon={ClipboardList} label="งานของฉัน" hint={activeTasks ? `${activeTasks} งานกำลังดำเนินการ · ฝากงานและจ้างฟรีแลนซ์` : "ฝากงานและจ้างฟรีแลนซ์"} />
          <MenuRow href="/goose" icon={Smile} label="ห่านของฉัน" hint="ยิ่งใช้ยิ่งกลายร่าง" trailing={<MyGoose track="user" size={40} />} />
          {caps.isKmutt ? <MenuRow href="/pickup-points" icon={MapPin} label="จุดนัดรับ" hint="ค่าเริ่มต้นสำหรับงานในมอ" /> : null}
          <MenuRow href="/profile/followers" icon={Users} label="ผู้ติดตาม" hint="ฐานลูกค้า · ร้านที่ฉันติดตาม" />
        </MenuCard>

        {caps.isKmutt && runnerMode ? (
          <MenuCard title="รับงานหารายได้ (โหมดรับงาน)">
            <MenuRow
              href={caps.canRun ? "/ant/services" : "/verify"}
              icon={BriefcaseBusiness}
              label="บริการฟรีแลนซ์ของฉัน"
              hint={caps.canRun ? (gigs?.length ? `${gigs.length} บริการ · สร้าง แก้ไข พักรับงาน` : "เปิดรับงานตามฝีมือ ทำออนไลน์หรือนัดเจอ") : "ยืนยันบัตรนักศึกษาก่อน แล้วเปิดบริการได้"}
            />
            <MenuRow href="/finance" icon={Wallet} label="กระเป๋าเงิน" hint="รายได้จากงานที่รับ (DEMO)" />
          </MenuCard>
        ) : null}

        <MenuCard title="บัญชีและความปลอดภัย">
          <MenuRow href="/verify" icon={ShieldCheck} label={caps.isKmutt ? "ยืนยันตัวตน" : "บัญชีที่ใช้เข้าสู่ระบบ"} hint={known ? caps.badge : undefined} />
          <MenuRow href="/safety" icon={ShieldCheck} label="ศูนย์ความปลอดภัย" hint="SOS · กฎ · รายงาน" />
          <MenuRow href="/settings/blocked" icon={Ban} label="ผู้ใช้ที่บล็อก" />
          {me ? <PhoneRow key={me.phone} phone={/^0\d{9}$/.test(me.phone.replace(/\D/g, "")) ? me.phone : ""} /> : null}
        </MenuCard>

        <h2 className="-mb-3 px-1 text-sm font-semibold text-ink-muted">การแสดงผล</h2>
        <Card>
          <ul className="divide-y divide-ink/6">
            <li className="flex min-h-16 items-center gap-3 px-4 py-3">
              <label htmlFor="set-motion" className="flex-1">
                <span className="block font-semibold">ลดการเคลื่อนไหว</span>
                <span className="text-sm text-ink-muted">ห่านและแอนิเมชันจะหยุดนิ่ง</span>
              </label>
              <Switch id="set-motion" checked={reduceMotion} onCheckedChange={(v) => setPrefs({ reduceMotion: v })} />
            </li>
            <ThemeRow />
            <LanguageRow />
            <li className="flex min-h-16 items-center gap-3 px-4 py-3">
              <span className="flex-1">
                <span className="block font-semibold">การแจ้งเตือนแบบพุช</span>
                <span className="text-sm text-ink-muted">เร็ว ๆ นี้</span>
              </span>
              <Switch checked={false} disabled aria-label="การแจ้งเตือนแบบพุช (ยังไม่เปิด)" />
            </li>
          </ul>
        </Card>
        {showTeamLinks ? (
          <section className="flex flex-col gap-2">
            <h2 className="px-1 text-sm font-semibold text-ink-muted">สำหรับทีมพัฒนา (เห็นเฉพาะตอนรันในเครื่อง)</h2>
            <Card>
              <ul className="divide-y divide-ink/6">
                <MenuRow href="/admin" icon={LayoutDashboard} label="หน้า Admin (เดโม)" />
                <MenuRow href="/dev/design-system" icon={Palette} label="Design system" />
                <MenuRow href="/dev/goose" icon={Smile} label="ห่านน้อย: ท่าทาง · ชุด · ร่าง" />
              </ul>
            </Card>
          </section>
        ) : null}
        <Card>
          <ul className="divide-y divide-ink/6">
            <MenuRow href="/privacy" icon={ShieldCheck} label="ความเป็นส่วนตัว · ขอลบบัญชี" />
          </ul>
        </Card>
        <div className="flex flex-col gap-3">
          <ResetDemoButton />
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
        <p className="text-center text-xs text-ink-muted">{dataSourceMode() === "supabase" ? "Waddle v1.1 · ข้อมูลเดโมเก็บในฐานข้อมูลของโครงงาน" : "Waddle v1.1 · ข้อมูลเดโมเก็บในเครื่องนี้เท่านั้น"}</p>
      </div>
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
              <li key={u.id} className="flex items-center gap-3 rounded-2xl border border-ink/5 bg-white p-3">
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
