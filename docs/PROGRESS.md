# ModHiw — PROGRESS

> อ่านไฟล์นี้ก่อนเริ่มทุกเซสชัน แล้วทำงานข้อถัดไปที่ยังไม่ติ๊กทันที
> สัญลักษณ์: `[x]` เสร็จและตรวจภาพแล้ว · `[ ]` ยังไม่ทำ · `[~]` ทำบางส่วน
> ทุกงานย่อยต้องผ่าน: lint + typecheck + ภาพหน้าจอ 390px (Playwright) ที่ดูแล้วเทียบ DESIGN.md

## เฟส 0 — บรีฟ
- [x] 0.1 BRIEF.md: เป้าหมาย ผู้ใช้ บริการ ขอบเขต สิ่งที่ไม่ทำ
- [x] 0.2 SCREENS.md: IA, sitemap, รายการหน้าจอทั้งหมด + route + โฟลเดอร์ feature
- [x] 0.3 FLOWS.md: flow หลัก (ฝากซื้ออาหาร, มดรับงาน, ส่งมอบ, ข้อพิพาท, ตลาด, กิจกรรม, Lost & Found)
- [x] 0.4 DESIGN.md: ทิศทาง, tokens, กฎคอมโพเนนต์, เกณฑ์ตรวจภาพ
- [x] 0.5 MASCOT.md: สเปกห่านน้อย + มด, 14 สถานะ, กฎการใช้
- [x] 0.6 COPY.md: แนวเขียนข้อความไทย
- [x] 0.7 DECISIONS.md: บันทึกการตัดสินใจ
- [x] เกณฑ์เฟส 0: ทุกบริการใน MASTER_PROMPT map ไปหน้าจอ, ทุกกฎความปลอดภัย map ไปหน้าจอ/คอมโพเนนต์ → commit

## เฟส 1 — ตั้งต้น + Design System
- [x] 1.1 Next.js App Router + TypeScript strict + Tailwind + ESLint
- [x] 1.2 shadcn/ui + Framer Motion + Playwright (ใช้ Chrome ในเครื่อง)
- [x] 1.3 โครงโฟลเดอร์: features/, components/ui, components/goose, lib/data (index → mock)
- [x] 1.4 Design tokens (CSS @theme) + ฟอนต์ Anuphan / Mali
- [x] 1.5 คอมโพเนนต์กลาง: Button(เกม), IconButton, Card, Badge, Chip, Input, Textarea, Segmented, Sheet, Avatar, Skeleton, EmptyState, DemoBanner, SafetyActions, ExampleTag, StatusTracker, ServiceIcon, SceneHeader, BottomNav, TopBar, AppShell
- [x] 1.6 หน้า /dev/design-system
- [x] 1.7 สคริปต์ตรวจ: lint, typecheck, shoot (390px), contrast
- [x] เกณฑ์เฟส 1: build ผ่าน, lint/typecheck 0 error, contrast AA ทุกคู่สีข้อความ, ภาพ design-system ตรวจแล้ว → commit

## เฟส 2 — ห่านน้อย
- [x] 2.1 SVG แยกชิ้น: ตัว หัว ปีก ตีน ตา ปาก แก้ม คิ้ว + มดแบกกล่อง
- [x] 2.2 พร็อพ/ชุด: เมนู แว่นขยาย กล่อง หมวกอาบน้ำ ตะกร้า ฟอง แว่นตา เก้าอี้ ผ้ากันเปื้อน ผ้าคาดหัว เหรียญ คอนเฟตติ Zzz ดาวมึน
- [x] 2.3 `<Goose state="..." />` 14 สถานะ ด้วย Framer Motion (LazyMotion)
- [x] 2.4 reduced motion, lazy-load (ไม่บล็อกเนื้อหา, กล่องขนาดคงที่), กันห่านซ้อนในหน้าเดียว, aria
- [x] 2.5 หน้า /dev/goose + ภาพหน้าจอตรวจทุกสถานะ
- [x] เกณฑ์เฟส 2: ครบ 14 สถานะ, ภาพตรวจแล้ว, ห่านแยก chunk, ไม่มี layout shift → commit

## เฟส 3 — ทุกหน้าแบบนิ่ง
- [ ] 3.1 types + mock data (ป้าย "ตัวอย่าง") + data source ผ่าน lib/data/index.ts
- [ ] 3.2 Shell: AppShell, BottomNav ผู้ใช้/มด, กรอบเดสก์ท็อป
- [ ] 3.3 ต้อนรับ + เข้าสู่ระบบ
- [ ] 3.4 หน้าแรก + ค้นหา + แจ้งเตือน
- [ ] 3.5 อาหาร: รายการร้าน, เมนู, ตัวเลือก, ตะกร้า, สรุปยอด/ชำระ DEMO, สั่งรวมรอบ
- [ ] 3.6 ส่งพัสดุ, ฝากของให้เพื่อน
- [ ] 3.7 ซักผ้า, จองห้องสมุด (รอยืนยันกฎ), Lost & Found
- [ ] 3.8 ตลาด: รายการ+ค้นหา, รายละเอียด, ลงขาย
- [ ] 3.9 กิจกรรม: บอร์ด, รายละเอียด+เข้าร่วม, สร้างประกาศ
- [ ] 3.10 งานของฉัน + tracker + ส่งมอบ + รีวิว + ข้อพิพาท
- [ ] 3.11 แชท: รายการ + ห้องแชทผูกงาน
- [ ] 3.12 โปรไฟล์ (ตัวเอง/คนอื่น), ตั้งค่า, จุดนัดรับ
- [ ] 3.13 โหมดมด: งานใกล้ฉัน, รายละเอียดงาน, งานที่ทำอยู่ + รหัส/รูป, กระเป๋า DEMO
- [ ] 3.14 ความปลอดภัย: SOS, รายงาน, บล็อก
- [ ] 3.15 Admin: แดชบอร์ด, ข้อพิพาท, รายงาน, ผู้ใช้, ประกาศ
- [ ] 3.16 ตรวจภาพทุกหน้า 390px
- [ ] เกณฑ์เฟส 3: ทุก route ใน SCREENS.md render ได้, DEMO ทุกหน้าเงิน, SOS/รายงาน/บล็อกทุกงาน, ป้ายตัวอย่าง → commit

## เฟส 4 — ต้นแบบกดได้
- [ ] 4.1 mock store ฝั่ง client (localStorage) + mutations ผ่าน lib/data
- [ ] 4.2 สลับบทบาท ผู้ใช้/มด, ออกจากระบบ/เข้าใหม่
- [ ] 4.3 flow อาหาร: ตัวเลือก → ตะกร้า → ชำระ DEMO → tracker
- [ ] 4.4 วงจรสถานะ: มดรับงาน → กำลังทำ → ส่งมอบ (รหัส+รูป) → ปล่อยเงิน → รีวิว | ยกเลิก | ข้อพิพาท
- [ ] 4.5 ฟอร์มทุกบริการ validate + สร้างงาน
- [ ] 4.6 ตลาด/กิจกรรม/Lost & Found: โพสต์ + เข้าร่วม + ให้มดส่ง
- [ ] 4.7 แชทส่งข้อความ
- [ ] 4.8 SOS/รายงาน/บล็อก/ข้อพิพาท + การกระทำของ Admin
- [ ] 4.9 Playwright e2e flow หลัก + ตรวจลิงก์ตาย
- [ ] เกณฑ์เฟส 4: e2e ผ่านทั้งหมด, ไม่มีลิงก์ตาย, ภาพตรวจแล้ว → commit

## เฟส 5 — ขัดเกลา + ล็อก UI
- [ ] 5.1 สถานะ loading / empty (ห่านหลับ) / error (ห่านล้ม) ครบทุกหน้ารายการ
- [ ] 5.2 motion: เปลี่ยนหน้า, sheet, ปุ่มยุบ, reduced motion
- [ ] 5.3 a11y: axe ทุกหน้า 0 serious/critical, focus ring, label, tap target ≥ 44px
- [ ] 5.4 contrast AA ยืนยันซ้ำ
- [ ] 5.5 performance: ห่าน lazy, ขนาด bundle, ไม่มี layout shift
- [ ] 5.6 ขัดข้อความตาม COPY.md
- [ ] 5.7 ภาพหน้าจอสุดท้ายทุกหน้า → docs/screens/ + docs/UI-LOCK.md
- [ ] เกณฑ์เฟส 5: e2e + axe + lint + typecheck + build ผ่าน → commit → tag `ui-locked`

## เฟส 6 — หลังบ้านหลัก (ยังไม่เริ่ม — นอกขอบเขตรอบนี้)
- [ ] Supabase (Postgres + RLS + Auth Azure + Realtime + Storage), สลับ lib/data → supabase

## เฟส 7 — เพิ่มทีละระบบ (ยังไม่เริ่ม)
- [ ] MapLibre + OSM, payment test mode, Vitest, Vercel
