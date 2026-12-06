# Waddle

Campus errands, on request — a mobile-first web app for KMUTT Bangmod.
Course project by **Group C09**.

แอปฝากงานในรั้วมหาลัย: โพสต์ว่าต้องการอะไร แล้วคน มจธ. เสนอราคาในแชท · คน มจธ. รับงานและเปิดร้านได้ · คนนอกสั่งได้หลังยืนยันบัตรประชาชน

> **DEMO:** front end only. Data lives in the browser (localStorage); no real payments, emails, SMS or ID checks.

## Features
- Post a request in 7 categories, with automatic screening of prohibited posts
- Price offers from runners as cards in a private chat; accept → demo escrow → 4-digit handoff code
- One-tap **Request | Run** mode switch
- Identity levels: view-only → verified requester → verified KMUTT member (run jobs, open a shop)
- Student shops: products with stock, allergens for homemade food, pickup orders
- Personal goose mascots that evolve with completed jobs

## Run locally
Requires Node.js 20+.

```bash
npm ci
npm run dev -- -p 3001
```

Open http://localhost:3001/login (Windows: double-click `start-redesign.bat`).

## Docs
- [docs/CONTINUE.md](docs/CONTINUE.md) — status, links, commands and backlog (start here)
- [docs/REDESIGN.md](docs/REDESIGN.md) — what changed, demo steps, access levels (Thai)
- [docs/spec/Waddle_SRS_v1.2.pdf](docs/spec/Waddle_SRS_v1.2.pdf) — Software Requirements Specification

## Tests
```bash
node scripts/request-flow.mjs   # requester flow
node scripts/ant-flow.mjs       # runner flow
node scripts/access-flow.mjs    # verification, view-only, student shop
```

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui and Framer Motion.
