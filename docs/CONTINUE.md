> ⚠️ **ไฟล์นี้เป็นบันทึกเก่า (10 พ.ย.)** — repo/เว็บที่อ้างถึงด้านล่างย้ายแล้ว · ปัจจุบันใช้ repo ของกลุ่มบน GitHub และเว็บ waddle-final.vercel.app · คนนอกจ้างฟรีแลนซ์/ทักแชทได้แล้ว (D-123) · ดูวิธีรันใน README.md และคู่มือนำเสนอใน docs/DEMO.md

# ทำต่อจากตรงนี้ (Waddle) — อัปเดต 10 พ.ย. 2026

ไฟล์นี้สรุปว่างานถึงไหนแล้ว อยู่ที่ไหน และจะทำต่อยังไง อ่านไฟล์นี้ก่อนเริ่มงานรอบใหม่ทุกครั้ง

## 1. สถานะล่าสุด
- แอป **Waddle** (เดิมคือ "มดหิ้ว / ModHiw" ของเพื่อน) รีดีไซน์เสร็จ: UI มินิมอล, ห่านประจำตัวกลายร่าง, ฝากงาน → ข้อเสนอราคาในแชท, ยืนยันตัวตน คน มจธ./คนนอก, คนนอกดูอย่างเดียวจนยืนยันบัตร, เปิดร้านของนักศึกษา, สวิตช์ "ฝากงาน | รับงาน"
- เอกสาร **SRS v1.2** (อังกฤษ) เสร็จ: `docs/spec/Waddle_SRS_v1.2.pdf` และสำเนาบน Desktop
- **GitHub (Private):** https://github.com/Fujisupakon/waddle — branch `master` (remote `origin`)
- **repo ทีม/เพื่อน (Private):** https://github.com/N4TIXE/Modhiw — branch `main` (remote `friend`) · เพื่อนตกลงให้ใช้เวอร์ชัน Waddle แทนของเดิม · ประวัติเก่าของเพื่อนยังอยู่
- **เว็บจริง:** https://waddle-seven.vercel.app (Vercel บัญชี `fujisupakon`, โปรเจกต์ `waddle`)
- ทดสอบอัตโนมัติ 3 ชุดผ่านทั้งบนเครื่อง (:3001) และบนเว็บจริง ไม่มี error

## 2. ที่อยู่ของทุกอย่าง
| อะไร | ที่ไหน |
|---|---|
| โปรเจกต์ (git) | `C:\Users\acer\Documents\ModHiw-redesign` |
| ต้นฉบับของเพื่อน (ห้ามแก้) | `C:\Users\acer\Downloads\modhiw\Modhiw-main\Modhiw-main` |
| รูปห่านต้นแบบ | `C:\Users\acer\Downloads\Goose.png` |
| Node.js (ไม่ได้ติดตั้งในระบบ) | `%LOCALAPPDATA%\hermes\tools\node-26.12.1-win32-x64` — ต้องใส่หน้า PATH เอง |
| GitHub CLI | `C:\Program Files\GitHub CLI\gh.exe` (ล็อกอินเป็น Fujisupakon แล้ว) |
| Vercel CLI | ติดตั้ง global ใต้ Node ของ Hermes (ล็อกอินเป็น fujisupakon แล้ว) — **เรียกจาก PowerShell** (shim ใน Git Bash พัง) |
| คู่มือรีดีไซน์ + ขั้นเดโม | `docs/REDESIGN.md` |
| แหล่งเอกสาร SRS | `docs/spec/` (`srs-body.template.html`, `srs-cover.html`, `build_srs.py`, `capture-screens.mjs`, `i18n-en.json`, `screens/`) |

## 3. คำสั่งที่ใช้บ่อย (PowerShell)
```powershell
$env:Path = "$env:LOCALAPPDATA\hermes\tools\node-26.12.1-win32-x64;C:\Program Files\GitHub CLI;" + $env:Path
Set-Location C:\Users\acer\Documents\ModHiw-redesign
```
- **เปิดแอปบนเครื่อง:** ดับเบิลคลิก `start-redesign.bat` → http://localhost:3001/login
- **ตรวจโค้ด:** `npx tsc --noEmit` และ `npx eslint app features components lib`
- **ทดสอบ:** `npm run test:moderation` (คลังคำ) และ `npm run test:flows` (= `home-flow` หน้าแรกตลาด/แท็บฝากงาน + `profile-flow` หน้าร้าน/ติดตาม/รีวิว + `runner-flow` ลำดับงานใหม่/ถอนตัว/หมดเวลา/ยืนยัน/คัดกรอง + `chat-flow` แชท/ปักหมุด/ชื่อเล่น/โทร/เสียง/งานใครก็รับ-ขอยืมเสนอราคา + `request-flow` ขอยืมของ + `ant-flow` + `access-flow`) หรือรันทีละไฟล์ `node scripts/<ชื่อ>.mjs` (ทดสอบเว็บจริง: `$env:BASE_URL="https://waddle-seven.vercel.app"`)
- **commit:** `git -c user.name="ModHiw redesign" -c user.email="noreply@anthropic.com" commit -m "..."` (เครื่องนี้ยังไม่ได้ตั้งชื่อผู้ commit)
- **อัปขึ้น GitHub:** ก่อนอื่น `git fetch friend` แล้วถ้าเพื่อนมี commit ใหม่ให้ `git merge friend/main` ก่อน จากนั้น `git push origin master` และ `git push friend master:main` (Claude Code ไม่ให้ Claude push เข้า repo เพื่อนเอง → ให้ผู้ใช้พิมพ์คำสั่งขึ้นต้นด้วย `!`)
- **แก้ไฟล์ที่มีภาษาไทยใน PowerShell:** ห้ามใช้ `Get-Content`/`Set-Content` เฉย ๆ (อ่านเป็น ANSI ทำให้ไทยเพี้ยน) → ใช้ Python หรือ Edit tool
- **อัปเดตเว็บจริง:** `vercel deploy --prod --yes` (Vercel ยังไม่ได้ผูกกับ GitHub จึงไม่ deploy เองตอน push)
- **สร้าง SRS ใหม่:**
  1. ถ่ายภาพหน้าจอ: `node docs/spec/capture-screens.mjs dump artifacts/spec-dump` (หาข้อความไทยที่ยังไม่มีคำแปล → เติมใน `i18n-en.json`) แล้ว `node docs/spec/capture-screens.mjs shoot artifacts/spec-shots` แล้วคัดลอก png ไป `docs/spec/screens/`
  2. `cd docs/spec; py -I build_srs.py <spec_dir> <node_dir> <out.pdf>` (ตรวจว่า "toc pages found … missing: []")
  3. เปลี่ยนเลขเวอร์ชันใน `srs-body.template.html` (Document control + ตารางประวัติ), `srs-cover.html`, `render.mjs` (หัวกระดาษ), `build_srs.py` (metadata)

## 4. สิ่งที่ตกลงกับผู้ใช้แล้ว (อย่าเปลี่ยนเอง)
- ชื่อผลิตภัณฑ์ **Waddle** (ไม่ใช้ชื่อ ModHiw) · กลุ่ม **C09** สมาชิก 4 คนและ TA (Khanom, James, Taxi) อยู่ในหน้า Document control ของ SRS
- **ผู้ให้บริการ/คนขาย = คน มจธ. ที่ยืนยันแล้วเท่านั้น** · ลูกค้าเป็นคนนอกได้
- คน มจธ. ยืนยัน = OTP อีเมล kmutt.ac.th + รหัสนักศึกษา 11 หลัก + รูปบัตรนักศึกษา
- คนนอก = Google / Facebook / เบอร์โทร + บัตรประชาชน 13 หลัก + เซลฟี่คู่บัตร + ยินยอม PDPA
- **คนนอกที่ยังไม่ยืนยัน = ดูได้อย่างเดียว** · **คนนอกเปิดร้านไม่ได้**
- สวิตช์ "ฝากงาน | รับงาน" ตำแหน่งเดียวกันทุกหน้าหลัก โหมดดูจาก URL (`/ant` = รับงาน)
- ตรวจโพสต์: คะแนนเสี่ยง 0–100 (เนื้อหา+บริบท+ผู้ใช้) · <30 โพสต์เลย · 30–59 โพสต์พร้อมป้าย "Under review" + เพดาน ฿100 · ≥60 บล็อก/พักไว้ · แก้เองได้ · รายงาน 2 ครั้งซ่อนอัตโนมัติ · มดที่ไว้ใจได้ (Lv.4+, ★4.5+) 2 คนโหวต แอดมินตัดสินเมื่อเสียงแตก · LLM = Typhoon API ฟรี (สำรอง Gemini Flash-Lite) และ fallback เป็นกฎคำ
- **(10 พ.ย. 2026 ผู้ใช้สั่งเพิ่ม — ทับข้อเดิมที่ขัดกัน)** ลำดับงาน: มีคนรับงานก่อน → ผู้ฝากจ่าย (พักกลาง) → ทำ → ผู้ฝากกด "ได้รับของแล้ว" → โอนให้มดทันที · **ไม่มีรหัส 4 หลักแล้ว** · มดถอนตัว/เหตุฉุกเฉิน → งานกลับขึ้นบอร์ด · งานไม่มีคนรับในเวลา → ปิดเองและเด้งออก · ทุกการลบ/ยกเลิก/โอนเงินต้องยืนยันอีกครั้ง · **คัดกรองโพสต์อัตโนมัติ ผ่าน/ไม่ผ่านทันที ไม่ต้องให้แอดมินอนุมัติ** (คำหยาบ ทางเพศ/คุกคาม หาคู่/แก้เหงา ขายบริการ ฯลฯ) — รายละเอียด docs/DECISIONS.md D-019 ถึง D-024 · ข้อที่ขัดกับ SRS v1.2 (คิว Under review / โหวตมด / แอดมินตัดสิน) ต้องแก้ SRS ตาม
- GitHub เป็น **Private** (มีโค้ดต้นฉบับของเพื่อนใน commit แรก และชื่อ+รหัสนักศึกษาใน SRS)

- **(10 พ.ย. 2026 รอบสอง)** งานทั่วไปผู้ฝากตั้งค่าจ้างเอง **ใครว่างก็กดรับได้** · **เสนอราคาใช้เฉพาะ "ขอยืมของ"** (ประกาศขอยืม → คนมีของเสนอค่ายืม) · แชทมี ⋯ ปักหมุด/ตั้งชื่อเล่นลูกค้าประจำ · หัวแชทมีโปรไฟล์ ชื่อ ปุ่มโทร (เฉพาะงานที่จ่ายแล้ว) · อัดข้อความเสียง · ข้อความติดกันรวบแบบ IG — D-025, D-026

- **(11 พ.ย. 2026)** ธีม **Cartoon Pop** สีสดแบบโปสเตอร์การ์ตูน (ไม่ลายตา) · **หน้าแรก = ตลาดนักศึกษา** (ค้นหา โปสเตอร์ หมวด+Other Popular Now New Product) · **แท็บฝากงาน = ฝากงานใหม่ + งานของฉัน** · ปุ่ม + โพสต์ — D-027 ถึง D-029 · จุดย้อนกลับก่อนรีดีไซน์: commit `d41e308`

- **(11 พ.ย. 2026 รอบสอง)** ฟอนต์ Prompt ทั้งเว็บ · หน้าแรกโครงแบบแอปสั่งอาหาร · ปุ่ม "+ ฝาก" แบบเดิม · **หน้าโปรไฟล์ร้าน** (แบนเนอร์ ติดตาม ฐานลูกค้า รีวิวโปรไฟล์) — D-030, D-031

## 5. งานที่ยังค้าง (เรียงตามความสำคัญ)
1. **หน้าแอดมินตรวจยืนยันตัวตน** — SRS (FR-23/26/27) บอกว่าแอดมินอนุมัติ/ปฏิเสธพร้อมเหตุผล แต่แอปยังใช้ปุ่ม "DEMO: อนุมัติแทนแอดมิน" ใน `features/account/verify-screen.tsx` → ทำคิวใน `features/admin/` (ต้อง seed ผู้ใช้อื่นที่รอตรวจ)
2. ~~ระบบตรวจโพสต์ตาม SRS v1.1+~~ → ผู้ใช้เปลี่ยนเป็นคัดกรองอัตโนมัติไม่มีคิวแอดมินแล้ว (D-023) เหลือ: ย้ายไปตรวจซ้ำฝั่งเซิร์ฟเวอร์ในเฟส 6 + อัปเดต SRS
2b. (เดิม) **ระบบตรวจโพสต์ตาม SRS v1.1+** — แอปตอนนี้ใช้กฎคำ `lib/moderation.ts` (block / review / ok) + แอดมินตรวจที่ `/admin/requests` ยังไม่มี: คะแนน 0–100, ป้าย Under review + เพดาน ฿100, โหวตของมดที่ไว้ใจได้, ซ่อนอัตโนมัติเมื่อรายงาน 2 ครั้ง, เรียก Typhoon/Gemini ฝั่งเซิร์ฟเวอร์
3. **ใส่รหัส/ชื่อวิชา** ใน SRS (`[Course code and name]` ใน `srs-body.template.html`) — ต้องถามผู้ใช้
4. **เพิ่ม collaborator** ใน GitHub ให้เพื่อนในกลุ่ม/TA — ต้องได้ชื่อบัญชี GitHub จากผู้ใช้ (`gh api -X PUT repos/Fujisupakon/waddle/collaborators/<user>`)
5. **ผูก Vercel กับ GitHub** ให้ deploy อัตโนมัติ — ต้องติดตั้ง Vercel GitHub App (เป็นการให้สิทธิ์ ต้องขอผู้ใช้ก่อน) แล้ว `vercel git connect`
6. เก็บกวาดชื่อเก่า "ModHiw" ในคอมเมนต์/console (`app/globals.css`, `components/goose/goose-registry.tsx`, `lib/data/types.ts`) และหน้า docs เก่าใน `docs/` (BRIEF, PROGRESS ฯลฯ ยังเป็นของเพื่อน)
7. ถ้าผู้ใช้อยากให้ commit เป็นชื่อตัวเอง: `git config --global user.name/user.email` (ถามก่อน)

## 6. ข้อควรระวัง
- ไฟล์ส่วนใหญ่เป็น CRLF → แก้ด้วยสคริปต์ Python (`io.open` อ่านแบบ universal newline, เขียน `newline="\n"`) หรือ Edit tool
- Next 16 `cacheComponents`: ใช้ `usePathname` ใน layout ต้องห่อ `<Suspense>` ไม่งั้นหน้า dynamic เช่น `/food/[storeId]` error
- Turbopack บางทีเสิร์ฟโค้ดเก่าหลังแก้เยอะ → ปิดเซิร์ฟเวอร์ ลบ `.next` แล้วเปิดใหม่
- พอร์ต 3001 ใช้ได้ทีละตัว (หน้าต่าง `start-redesign.bat` ต้องเปิดค้างไว้)
- ลิงก์ deployment ที่มีเลขสุ่ม (waddle-xxxx-fujisupakon.vercel.app) ต้องล็อกอิน Vercel — ส่งเฉพาะ waddle-seven.vercel.app
- ข้อมูลเดโมอยู่ใน localStorage (`DB_VERSION` ใน `lib/data/mock/seed.ts`) — เปลี่ยน seed ต้องเพิ่มเลขเวอร์ชัน
