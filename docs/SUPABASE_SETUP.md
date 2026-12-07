# ตั้งค่า Supabase ให้ Waddle (ทำครั้งเดียว ~30–45 นาที)

ใครในทีมทำก็ได้ ขอแค่ทำตามลำดับ · รายละเอียดสถาปัตยกรรมอยู่ที่ `docs/BACKEND.md`

> **สถานะ (7 ธ.ค. 2026):** สร้างโปรเจกต์ `waddle` (ref `iscylmzzzhtlroiwfjfe`, Singapore) แล้ว · ลง migration ครบทุกไฟล์ + ข้อมูลตัวอย่างแล้ว · ทดสอบลำดับงานและ RLS บนฐานข้อมูลจริงผ่าน
> **ที่ยังต้องทำในหน้า Dashboard:** ข้อ 4 (Authentication) และข้อ 5 (ตัวแปรแวดล้อม) · ค่า URL และ publishable key อยู่ใน `.env.supabase.example`


## 1. สร้างโปรเจกต์ (5 นาที)
1. เข้า https://supabase.com → **New project**
2. ชื่อ `waddle` · Region **Southeast Asia (Singapore)** · ตั้ง Database password แล้วเก็บไว้ในที่ปลอดภัย (ห้ามส่งในแชทกลุ่ม)
3. แผน **Free** พอสำหรับเดโม (โปรเจกต์ฟรีจะพักถ้าไม่มีใครใช้ 1 สัปดาห์ → เปิดเช็กก่อนวันนำเสนอ)

## 2. เก็บค่าที่ต้องใช้ (Project Settings → API)
| ค่า | ใส่ที่ |
|---|---|
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| anon / publishable key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| service_role / secret key | `SUPABASE_SERVICE_ROLE_KEY` (**ลับ** ใส่เฉพาะ `.env.local` และ Vercel) |

## 3. สร้างตารางและข้อมูลตัวอย่าง
**วิธี A — Supabase CLI (แนะนำ)** รันที่โฟลเดอร์โปรเจกต์
```bash
npx supabase login
npx supabase link --project-ref <ref จาก URL ของโปรเจกต์>
npx supabase db push --include-seed
```
**วิธี B — ไม่ใช้ CLI**: Dashboard → **SQL Editor** → เปิดไฟล์ใน `supabase/migrations/` ทีละไฟล์ **เรียงตามชื่อ** วางแล้วกด Run จนครบ แล้วรัน `supabase/seed.sql` เป็นไฟล์สุดท้าย

ตรวจ: Table Editor ต้องเห็นตาราง `tasks`, `profiles`, `stores` และมีข้อมูลตัวอย่าง (ร้านป้าแดง ฯลฯ)

ล้างข้อมูลที่เกิดตอนซ้อมแล้วโหลดข้อมูลตัวอย่างใหม่ (ไม่ลบบัญชีผู้ใช้): `select public.demo_reset();` ใน SQL Editor หรือ `npm run demo:reset` (อ่านคีย์จาก `.env.local`) · ไฟล์ `supabase/reset-demo.sql` ทำแบบเดียวกันโดยไม่ต้องมีฟังก์ชัน · ถ้าแก้ `lib/data/mock/seed.ts` ให้สร้าง seed.sql, reset-demo.sql และ migration 8970 ใหม่ทั้งสามไฟล์ (คำสั่งอยู่หัวไฟล์) · ขั้นตอนวันนำเสนอทั้งหมดอยู่ที่ `docs/DEMO.md`

## 4. ตั้งค่า Authentication
**URL Configuration**
- Site URL: `https://waddle-seven.vercel.app`
- Redirect URLs: `https://waddle-seven.vercel.app/**` และ `http://localhost:3001/**`

**Email (ล็อกอินด้วยรหัส 6 หลัก)**
- Providers → Email: เปิด · Email OTP length = 6 · OTP expiry = 600 วินาที
- Email Templates → **Magic Link**, **Confirm signup** และ **Change Email Address**: วางเนื้อหาจาก `supabase/templates/magic_link.html`, `confirmation.html` และ `email_change.html` ตามลำดับ (ส่งเป็นรหัส ไม่มีลิงก์ เพราะระบบสแกนลิงก์ของอีเมลมหาลัยอาจกดลิงก์แทนเราจนรหัสใช้ไม่ได้) · หัวข้ออีเมลดูได้ใน `supabase/config.toml`
- Providers → Email: **ปิด Secure email change** — คนที่เข้าด้วย Google แล้วเพิ่มอีเมล มจธ. จะได้กรอกรหัสจากอีเมลใหม่ชุดเดียว (ถ้าเปิดไว้ Supabase จะส่งรหัสไปอีเมลเดิมด้วยและรอทั้งสองรหัส แต่หน้าแอปถามรหัสครั้งเดียว)
- **SMTP Settings (จำเป็น)**: อีเมลในตัวของ Supabase ส่งได้เฉพาะสมาชิกทีมในองค์กร Supabase และราว 2 ฉบับ/ชั่วโมง → นักศึกษาคนอื่นจะได้ error "Email address not authorized"
  - ไม่มีโดเมนของตัวเอง → ใช้ Gmail: เปิด 2-Step Verification แล้วสร้าง App password ที่ myaccount.google.com/apppasswords · Host `smtp.gmail.com` · Port `465` · Username = อีเมล Gmail เต็ม · Password = App password 16 ตัว (ไม่มีช่องว่าง) · Sender email = อีเมล Gmail เดียวกัน · Sender name `Waddle` (Gmail ส่วนตัวส่งได้ราว 500 ฉบับ/วัน)
  - Resend ใช้ได้เฉพาะเมื่อมีโดเมนที่ยืนยันแล้ว (ถ้าใช้ onboarding@resend.dev จะส่งได้แค่อีเมลเจ้าของบัญชี Resend)
  - Authentication → Rate Limits: ตั้งอีเมลต่อชั่วโมงเป็น 100 (ค่าเริ่มต้นหลังเปิด SMTP คือ 30)
- เช็กว่าใช้ได้: `run-e2e.ps1 -Suite otp -Email <อีเมล มจธ. ของคุณ>` หรือ `npm run check:otp` (ขอรหัส → พิมพ์รหัสจากอีเมล → เช็กว่าได้บัญชี kmutt · บัญชีที่สร้างตอนทดสอบถูกลบทิ้ง)

**Google / Facebook (ถ้าทันทำ)**
- Google Cloud Console → OAuth client (Web) · Meta for Developers → Facebook Login
- Redirect URI ทั้งสองเจ้า: `https://iscylmzzzhtlroiwfjfe.supabase.co/auth/v1/callback`
- ฝั่งโค้ดพร้อมแล้ว (`linkSocial` ใน `lib/data/supabase/session.ts` + `app/auth/callback`) · หน้า `/login` ตอนนี้ยังเรียกล็อกอินเดโม ต้องให้ frontend เปลี่ยนปุ่ม Google/Facebook ไปเรียก `data.linkSocial(provider)`
- นำ Client ID / Secret มาใส่ที่ Authentication → Providers → Google / Facebook

## 5. ใส่ตัวแปรแวดล้อม
`.env.local` ในเครื่อง (คัดลอกจาก `.env.example`) และ **Vercel → Project → Settings → Environment Variables**
```
NEXT_PUBLIC_DATA_SOURCE=supabase      # mock = ใช้ข้อมูลจำลองเหมือนเดิม
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
TYPHOON_API_KEY=...                   # ไม่ใส่ = คัดกรองด้วยกฎคำอย่างเดียว
GEMINI_API_KEY=...
ALLOW_DEMO_RPC=true                   # เปิดปุ่มเดโม (จำลองอีกฝั่ง/อนุมัติแทนแอดมิน) สำหรับวันนำเสนอ
```
แล้ว deploy ใหม่

**ขอ key ของ LLM (ฟรีทั้งคู่ ไม่ต้องใช้บัตร)**
- Typhoon: playground.opentyphoon.ai → ล็อกอิน → API Keys → สร้าง key → `TYPHOON_API_KEY` (แผนฟรี 200 คำขอ/นาที)
- Gemini: aistudio.google.com/apikey → Create API key → `GEMINI_API_KEY` (แผนฟรี ไม่ต้องเปิด billing)
- เช็กว่า key ใช้ได้: `npm run check:llm` หรือ `run-e2e.ps1 -Suite llm` — ถ้าขึ้นว่าไม่พบรุ่น ให้ใส่ชื่อรุ่นที่ใช้ได้ใน `TYPHOON_MODEL` / `GEMINI_MODEL`
- แอปส่งไปเฉพาะข้อความโพสต์ (ไม่มีชื่อ เบอร์ หรือข้อมูลบัญชี, NFR-05) · แผนฟรีของทั้งสองเจ้าอาจนำข้อมูลที่ส่งไปใช้ปรับปรุงโมเดล

## 6. เช็กว่าใช้ได้
- [ ] เปิดเว็บแล้วหน้าแรกโหลดร้านตัวอย่างได้
- [ ] ล็อกอินด้วยอีเมล @kmutt.ac.th ได้รหัส 6 หลักในอีเมล
- [ ] โพสต์งานที่มีคำหยาบ → ถูกปฏิเสธพร้อมเหตุผล
- [ ] เปิด 2 เบราว์เซอร์ (ผู้ฝาก + มด) แล้วเดินงานครบ: รับงาน → จ่าย → ส่ง → ได้รับของ
- [ ] แชทระหว่างสองเบราว์เซอร์ขึ้นทันทีโดยไม่ต้องรีเฟรช
