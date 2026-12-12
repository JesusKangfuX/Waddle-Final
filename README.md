# Waddle

Campus errands, food, a student market and freelance work — a mobile-first web app for KMUTT Bangmod.
Course project by **Group C09**.

แอปของคน มจธ.: ฝากงานในมอ สั่งอาหาร/ร้านนักศึกษา ตลาดมือสอง และจ้างฟรีแลนซ์นักศึกษา · คน มจธ. รับงาน เปิดบริการ และเปิดร้านได้ · บุคคลทั่วไปจ้างฟรีแลนซ์และทักแชทได้ (ไม่ต้องยืนยันบัตรแล้ว · D-123)

> **DEMO:** ไม่มีการจ่ายเงินจริง ไม่มี SMS จริง · การยืนยันบัตรนักศึกษาเช็กแค่รูปแบบรหัสแล้วอนุมัติอัตโนมัติ (ยังไม่ได้ตรวจกับทะเบียนจริง)
> ข้อมูลมีสองโหมด: `NEXT_PUBLIC_DATA_SOURCE=supabase` (ฐานข้อมูลจริง · เวอร์ชันส่ง) หรือไม่ตั้ง = mock ในเบราว์เซอร์ (localStorage)

## Features
- ฝากงานในมอ (ฝากซื้อ ส่งพัสดุ ปริ้น ห้องสมุด ฯลฯ): คนฝากตั้งค่าหิ้วเอง คนแรกที่กดรับได้งาน · ระบบถือเงินไว้ (DEMO) จนคนฝากกด “ได้รับของแล้ว” · ใบเสร็จค่าของคืนส่วนต่างอัตโนมัติ
- สั่งอาหารผ่านตะกร้า (หลายร้านในสถานที่เดียว) · รอบสั่งรวม · ร้านนักศึกษาแบบนัดรับเอง/ให้คนหิ้วส่ง
- ตลาดมือสอง · ฟรีแลนซ์นักศึกษา (แพ็กเกจ ใบเสนอราคา งวดเงิน ส่งงาน/ขอแก้)
- 3 โหมดในตั้งค่า: จ้าง/ฝาก · รับงาน · ร้านค้า
- คัดกรองโพสต์/ข้อความต้องห้ามอัตโนมัติ (กฎคำ + LLM)
- ห่านประจำตัวที่โตตามงานที่ทำจริง

## Run locally
Requires Node.js 20+.

```bash
npm ci
npm run dev
```

Open http://localhost:3000 (Windows: double-click `start-redesign.bat`). ไม่ตั้ง env = โหมด mock

## Docs
- [docs/DEMO.md](docs/DEMO.md) — คู่มือวันนำเสนอ (โหมด Supabase)
- [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md) — ตั้งค่าฐานข้อมูลครั้งแรก
- [docs/spec/Waddle_SRS_v1.2.pdf](docs/spec/Waddle_SRS_v1.2.pdf) — Software Requirements Specification

## Checks
```bash
npm run check            # lint + typecheck + contrast (ทั้งโหมดสว่าง/มืด)
npm run test:moderation  # คลังคำต้องห้าม
npm run i18n:missing     # ข้อความไทยที่ยังไม่มีคำแปลอังกฤษ
```

สคริปต์ `scripts/*-flow.mjs` เขียนไว้กับหน้าจอรุ่นก่อน บางชุดยังไม่ได้อัปเดตตามหน้าจอปัจจุบัน — อย่าอ้างว่า “ทดสอบผ่านทั้งหมด” จนกว่าจะรันผ่านจริง

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui and Framer Motion.
