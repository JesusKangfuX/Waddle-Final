"use client";

import { useState } from "react";
import { Bike, Heart, MapPin, Plus, Search, ShoppingBag } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { BottomNav } from "@/components/ui/bottom-nav";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Chip } from "@/components/ui/chip";
import { DemoBanner } from "@/components/ui/demo-banner";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ExampleTag } from "@/components/ui/example-tag";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { MobileFrame } from "@/components/ui/mobile-frame";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RadioGroup, RadioRow } from "@/components/ui/radio-group";
import { SafetyActions } from "@/components/ui/safety-actions";
import { SceneBanner, SceneHeader } from "@/components/ui/scene-header";
import { Section } from "@/components/ui/section";
import { ServiceIcon } from "@/components/ui/service-icon";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ListSkeleton } from "@/components/ui/skeleton";
import { StatusBadge, StatusTracker } from "@/components/ui/status-tracker";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MaskedContact, RatingStars } from "@/components/ui/task-bits";
import { TopBar } from "@/components/ui/top-bar";
import { SERVICES } from "@/lib/services";
import { toast } from "@/lib/toast";

const SWATCHES = [
  ["ink", "bg-ink"],
  ["ink-soft", "bg-ink-soft"],
  ["ink-muted", "bg-ink-muted"],
  ["cream", "bg-cream"],
  ["cream-deep", "bg-cream-deep"],
  ["white", "bg-white"],
  ["orange-500", "bg-orange-500"],
  ["orange-700", "bg-orange-700"],
  ["orange-100", "bg-orange-100"],
  ["sky-500", "bg-sky-500"],
  ["sky-300", "bg-sky-300"],
  ["sky-100", "bg-sky-100"],
  ["grass-500", "bg-grass-500"],
  ["grass-300", "bg-grass-300"],
  ["grass-100", "bg-grass-100"],
  ["sun-400", "bg-sun-400"],
  ["sun-100", "bg-sun-100"],
  ["red-600", "bg-red-600"],
  ["red-100", "bg-red-100"],
  ["cheek", "bg-cheek"],
] as const;

const now = Date.now();
const iso = (minAgo: number) => new Date(now - minAgo * 60000).toISOString();

export function DesignSystemScreen() {
  const [chip, setChip] = useState("all");
  const [qty, setQty] = useState(1);
  const [on, setOn] = useState(true);

  return (
    <MobileFrame>
      <TopBar title="Design System" subtitle="Waddle · docs/DESIGN.md" backHref="/" />
      <main className="flex flex-col gap-8 px-4 pb-nav pt-2">
        <Section title="ฉาก (เฉพาะหัว/แบนเนอร์)">
          <SceneHeader className="-mx-4 h-44 rounded-t-none">
            <div className="flex h-full flex-col justify-end p-5">
              <p className="text-outline text-3xl">ฝากอะไรดีวันนี้?</p>
            </div>
          </SceneHeader>
          <SceneBanner className="h-32">
            <div className="flex h-full flex-col justify-center p-4">
              <p className="text-outline text-2xl">สั่งรวมรอบ ค่าหิ้วหาร!</p>
              <p className="mt-1 w-fit rounded-full bg-white/90 px-2 text-sm font-semibold text-ink">คนรับงานกำลังไปโรงอาหาร 12:00 น.</p>
            </div>
          </SceneBanner>
        </Section>

        <Section title="สี">
          <div className="grid grid-cols-4 gap-2">
            {SWATCHES.map(([name, cls]) => (
              <div key={name} className="flex flex-col items-center gap-1">
                <span className={`h-12 w-full rounded-md border border-line ${cls}`} />
                <span className="text-xs text-ink-muted">{name}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section title="ตัวอักษร">
          <div className="flex flex-col gap-2">
            <p className="font-display text-3xl font-bold">Display ห่านน้อย 30</p>
            <p className="font-display text-2xl font-bold">Title ชื่อหน้า 22</p>
            <p className="text-lg font-bold">Heading หัวข้อส่วน 18</p>
            <p className="text-base">Body เนื้อหาอ่านง่าย ฝากซื้อข้าวมันไก่ ไม่เอาหนัง 16</p>
            <p className="text-sm text-ink-muted">Small คำอธิบายรอง 14</p>
            <p className="text-xs font-medium text-ink-muted">Caption ป้ายกำกับ 12</p>
          </div>
        </Section>

        <Section title="ปุ่ม">
          <div className="flex flex-col gap-3">
            <Button size="lg" className="w-full">
              ใส่ตะกร้า · ฿55
            </Button>
            <div className="flex flex-wrap gap-3">
              <Button variant="secondary">ปุ่มรอง</Button>
              <Button variant="sky">ฟ้า</Button>
              <Button variant="grass">ส่งมอบ</Button>
              <Button variant="sun">เหลือง</Button>
              <Button variant="danger">SOS</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="link">ลิงก์</Button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm">เล็ก</Button>
              <Button size="sm" variant="secondary">
                <Plus /> เพิ่ม
              </Button>
              <Button disabled>กดไม่ได้</Button>
              <Button loading variant="secondary">
                กำลังส่ง
              </Button>
              <IconButton aria-label="ค้นหา" icon={<Search />} />
              <IconButton aria-label="ถูกใจ" icon={<Heart />} variant="primary" />
            </div>
          </div>
        </Section>

        <Section title="ป้าย">
          <div className="flex flex-wrap gap-2">
            <Badge>ทั่วไป</Badge>
            <Badge tone="orange">ขายดี</Badge>
            <Badge tone="sky">ใหม่</Badge>
            <Badge tone="grass">เปิดอยู่</Badge>
            <Badge tone="sun">รอยืนยันกฎห้องสมุด</Badge>
            <Badge tone="red">ข้อพิพาท</Badge>
            <Badge tone="ink">คนรับงาน</Badge>
            <ExampleTag />
            <StatusBadge status="in_progress" />
          </div>
          <DemoBanner />
        </Section>

        <Section title="ชิป / แท็บ">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
            {[
              ["all", "ทั้งหมด"],
              ["rice", "ข้าว"],
              ["noodle", "เส้น"],
              ["drink", "เครื่องดื่ม"],
            ].map(([k, l]) => (
              <Chip key={k} selected={chip === k} onClick={() => setChip(k)}>
                {l}
              </Chip>
            ))}
          </div>
          <Tabs defaultValue="active">
            <TabsList>
              <TabsTrigger value="active">กำลังดำเนินการ</TabsTrigger>
              <TabsTrigger value="history">ประวัติ</TabsTrigger>
            </TabsList>
            <TabsContent value="active">
              <p className="text-sm text-ink-muted">เนื้อหาแท็บ</p>
            </TabsContent>
          </Tabs>
        </Section>

        <Section title="ฟอร์ม">
          <div className="flex flex-col gap-4">
            <Field label="จุดรับของ" htmlFor="ds-a" hint="เลือกจุดนัดรับไว้ก่อนเพื่อความปลอดภัย">
              <Input id="ds-a" placeholder="เช่น หน้าตึก CB2" />
            </Field>
            <Field label="หมายเหตุ" htmlFor="ds-b" optional>
              <Textarea id="ds-b" placeholder="เช่น ไม่ใส่ผัก" />
            </Field>
            <Field label="ขนาดพัสดุ" htmlFor="ds-c" error="กรุณาเลือกขนาดพัสดุ">
              <Select id="ds-c" aria-invalid defaultValue="">
                <option value="" disabled>
                  เลือกขนาด
                </option>
                <option>S</option>
              </Select>
            </Field>
            <RadioGroup defaultValue="point">
              <RadioRow id="ds-r1" value="point" title="จุดนัดรับ" description="ปลอดภัยกว่า แนะนำ" trailing={<MapPin className="size-5" />} />
              <RadioRow id="ds-r2" value="room" title="หน้าห้อง" description="คนรับงานจะเห็นเลขห้องหลังรับงาน" />
            </RadioGroup>
            <label className="flex items-center gap-3 text-base">
              <Checkbox defaultChecked /> ยอมรับกฎสินค้าต้องห้าม
            </label>
            <label className="flex items-center justify-between gap-3 text-base font-semibold">
              ออนไลน์รับงาน
              <Switch checked={on} onCheckedChange={setOn} />
            </label>
            <QtyStepper value={qty} onChange={setQty} />
          </div>
        </Section>

        <Section title="บริการ">
          <div className="grid grid-cols-4 gap-y-3">
            {SERVICES.map((s) => (
              <ServiceIcon key={s.key} service={s} />
            ))}
          </div>
        </Section>

        <Section title="การ์ด">
          <Card interactive className="flex items-center gap-3 p-3">
            <span className="grid size-16 place-items-center rounded-lg bg-orange-100 text-3xl" aria-hidden>
              🍛
            </span>
            <div className="flex-1">
              <p className="font-bold">ข้าวแกงป้าแดง</p>
              <p className="text-sm text-ink-muted">โรงอาหาร · 15 นาที · ค่าหิ้ว ฿10</p>
              <div className="mt-1 flex items-center gap-2">
                <RatingStars value={4.7} />
                <ExampleTag />
              </div>
            </div>
          </Card>
          <Card className="flex items-center gap-3 p-4">
            <Avatar name="ต้น" tone="grass" verified />
            <div className="flex-1">
              <p className="font-bold">ต้น · คนรับงาน</p>
              <p className="text-sm text-ink-muted">สถาปัตย์ ปี 3 · ส่งแล้ว 128 งาน</p>
            </div>
            <Badge tone="ink">
              <Bike /> คนรับงาน
            </Badge>
          </Card>
          <div className="flex gap-3">
            <Avatar name="ฟ้า" tone="sky" size="sm" />
            <Avatar name="เมย์" tone="orange" />
            <Avatar name="ใบเตย" tone="sun" size="lg" />
            <Avatar name="Admin" tone="ink" size="lg" />
          </div>
        </Section>

        <Section title="Tracker">
          <Card className="p-4">
            <StatusTracker
              status="in_progress"
              timeline={[
                { status: "open", at: iso(30) },
                { status: "awaiting_payment", at: iso(25) },
                { status: "paid", at: iso(20) },
                { status: "in_progress", at: iso(10) },
              ]}
            />
          </Card>
          <Card className="p-4">
            <StatusTracker
              status="disputed"
              timeline={[
                { status: "open", at: iso(90) },
                { status: "awaiting_payment", at: iso(88) },
                { status: "paid", at: iso(80) },
                { status: "in_progress", at: iso(70) },
                { status: "delivered", at: iso(60) },
                { status: "disputed", at: iso(30) },
              ]}
            />
          </Card>
          <Card className="flex flex-col gap-3 p-4">
            <MaskedContact revealed={false} />
            <MaskedContact revealed phone="08x-xxx-1234 (ตัวอย่าง)" detail="หอพัก ห้อง 512 (ตัวอย่าง)" />
          </Card>
          <SafetyActions taskId="t-demo" userId="u-ant1" userName="ต้น" onBlock={() => toast("บล็อกแล้ว", "success")} />
        </Section>

        <Section title="Sheet / Dialog / Toast">
          <div className="flex flex-wrap gap-3">
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="secondary">เปิด sheet</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetTitle>เลือกจุดนัดรับ</SheetTitle>
                <SheetDescription>ค่าเริ่มต้นส่งที่จุดนัดรับเพื่อความปลอดภัย</SheetDescription>
                <div className="py-4">
                  <Button className="w-full">ยืนยัน</Button>
                </div>
              </SheetContent>
            </Sheet>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secondary">เปิด dialog</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogTitle>ยกเลิกงานนี้?</DialogTitle>
                <DialogDescription>เงินที่ระบบถือไว้จะคืนเข้ากระเป๋า DEMO</DialogDescription>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <DialogClose asChild>
                    <Button variant="secondary">ไม่ยกเลิก</Button>
                  </DialogClose>
                  <DialogClose asChild>
                    <Button variant="danger">ยกเลิกงาน</Button>
                  </DialogClose>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="secondary" onClick={() => toast("ใส่ตะกร้าแล้ว", "success")}>
              <ShoppingBag /> toast
            </Button>
          </div>
        </Section>

        <Section title="โหลด / ว่าง">
          <ListSkeleton rows={2} />
          <Card>
            <EmptyState title="ยังไม่มีงานฝาก" description="ลองฝากซื้อข้าวมื้อแรกไหม" action={<Button size="sm">ฝากซื้ออาหาร</Button>} />
          </Card>
        </Section>
      </main>
      <BottomNav role="user" badges={{ chat: 2, notifications: 5 }} />
    </MobileFrame>
  );
}
