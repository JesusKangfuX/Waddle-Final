/**
 * ทดสอบตัวแปลงแถว → type ของ fork D2 (ร้าน เมนู ตลาด กิจกรรม ของหาย หน้าร้าน จุดนัดรับ)
 * และลำดับฟีดตลาด (buildMarketItems) ว่าได้ผลเหมือน mock
 *
 * สร้างฐานข้อมูลใหม่เอง (stub + migrations + seed — ไม่รันไฟล์ทดสอบ SQL อื่นที่เพิ่มแถวทดสอบ) แล้วเทียบกับ mock
 *   export PGHOST=/tmp PGPORT=54329 PGUSER=postgres PATH=/usr/lib/postgresql/16/bin:$PATH
 *   TEST_DB=waddle_forkd2 npx tsx --tsconfig tsconfig.json scripts/supabase-market-mapper-test.ts
 * เวลาแบบ "วันที่ + เวลา" ใน seed คิดตามเวลาไทย จึงตั้ง TZ ของการทดสอบเป็น Asia/Bangkok
 */
process.env.TZ = "Asia/Bangkok";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { createSeed } from "../lib/data/mock/seed";
import { data as mockData } from "../lib/data/mock/index";
import type { MarketQuery } from "../lib/data/types";
import { buildMarketItems, type MarketSource } from "../lib/data/supabase/market-items";
import {
  mapActivity,
  mapListing,
  mapLostFound,
  mapMenuItem,
  mapPickupPoint,
  mapStore,
  mapStorefront,
  sortListings,
  sortLostFound,
  sortMenu,
  sortPickupPoints,
  sortStores,
  type ActivityRow,
  type ListingRow,
  type LostFoundRow,
  type MenuItemRow,
  type PickupPointRow,
  type StoreRow,
  type StorefrontRow,
} from "../lib/data/supabase/market-mappers";

const DB = process.env.TEST_DB ?? "waddle_forkd2";
/** ต้องตรงกับ USER_UUID ใน supabase/seed/generate-seed.ts */
const USER_UUID: Record<string, string> = {
  "u-me": "00000000-0000-4000-8000-000000000001",
  "u-ton": "00000000-0000-4000-8000-000000000002",
  "u-may": "00000000-0000-4000-8000-000000000003",
  "u-bank": "00000000-0000-4000-8000-000000000004",
  "u-ploy": "00000000-0000-4000-8000-000000000005",
  "u-nut": "00000000-0000-4000-8000-000000000006",
  "u-mew": "00000000-0000-4000-8000-000000000007",
  "u-pun": "00000000-0000-4000-8000-000000000008",
  "u-june": "00000000-0000-4000-8000-000000000009",
  "u-admin": "00000000-0000-4000-8000-000000000010",
  "u-x1": "00000000-0000-4000-8000-000000000011",
  "u-x2": "00000000-0000-4000-8000-000000000012",
  "u-x3": "00000000-0000-4000-8000-000000000013",
  "u-x4": "00000000-0000-4000-8000-000000000014",
  "u-x7": "00000000-0000-4000-8000-000000000017",
  "u-x8": "00000000-0000-4000-8000-000000000018",
  "u-x9": "00000000-0000-4000-8000-000000000019",
};
const MOCK_ID = Object.fromEntries(Object.entries(USER_UUID).map(([k, v]) => [v, k]));
const back = (uuid: string) => MOCK_ID[uuid] ?? uuid;

/** เวลาใน DB ต่างจาก mock ได้เท่าเวลาที่โหลด seed กับเวลาที่รันทดสอบห่างกัน */
const TIME_TOLERANCE_MS = 30 * 60_000;

/** ฐานข้อมูลสะอาด: stub ของ Supabase → migrations ทั้งหมด → seed */
function rebuildDb() {
  execFileSync("dropdb", ["--if-exists", DB], { stdio: "ignore" });
  execFileSync("createdb", [DB]);
  const files = [
    "supabase/tests/_supabase_stub.sql",
    ...readdirSync("supabase/migrations")
      .filter((f) => f.endsWith(".sql"))
      .sort()
      .map((f) => `supabase/migrations/${f}`),
    "supabase/seed.sql",
  ];
  for (const f of files) execFileSync("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
}

function query<T>(sql: string): T[] {
  const out = execFileSync("psql", ["-X", "-At", "-d", DB, "-c", `select coalesce(json_agg(t), '[]'::json) from (${sql}) t`], {
    encoding: "utf8",
  });
  return JSON.parse(out.trim()) as T[];
}

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail?: unknown) {
  if (ok) pass++;
  else {
    fail++;
    console.log(`FAIL  ${name}`);
    if (detail !== undefined) console.log("      ", typeof detail === "string" ? detail : JSON.stringify(detail));
  }
}

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
/** เทียบลึก: เวลาเทียบแบบยอมคลาดได้ · คีย์ที่เป็น undefined ไม่นับ */
function diff(a: unknown, b: unknown, path = ""): string | null {
  if (typeof a === "string" && typeof b === "string" && ISO_RE.test(a) && ISO_RE.test(b)) {
    return Math.abs(Date.parse(a) - Date.parse(b)) <= TIME_TOLERANCE_MS ? null : `${path}: ${a} != ${b}`;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return `${path}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`;
    for (let i = 0; i < a.length; i++) {
      const d = diff(a[i], b[i], `${path}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      const av = (a as Record<string, unknown>)[k];
      const bv = (b as Record<string, unknown>)[k];
      if (av === undefined && bv === undefined) continue;
      const d = diff(av, bv, `${path}.${k}`);
      if (d) return d;
    }
    return null;
  }
  return a === b ? null : `${path}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`;
}

function omit<T extends object>(o: T, ...keys: string[]): T {
  const c = { ...o } as Record<string, unknown>;
  for (const k of keys) delete c[k];
  return c as T;
}

async function main() {
  rebuildDb();
  const seed = createSeed();

  /* ---------- จุดนัดรับ ---------- */
  const points = sortPickupPoints(query<PickupPointRow>("select * from pickup_points").map(mapPickupPoint));
  check("pickup points: same order and fields as mock", diff(points, seed.pickupPoints) === null, diff(points, seed.pickupPoints));

  /* ---------- ร้าน ---------- */
  const storeRows = query<StoreRow>("select * from stores");
  const stores = storeRows.map(mapStore).map((s) => (s.ownerId ? { ...s, ownerId: back(s.ownerId) } : s));
  check("stores: count", stores.length === seed.stores.length, `${stores.length} vs ${seed.stores.length}`);
  for (const s of seed.stores) {
    const m = stores.find((x) => x.id === s.id);
    if (!m) {
      check(`store ${s.id} exists`, false);
      continue;
    }
    // ร้านใน seed ที่ไม่มี createdAt → DB ใส่วันที่ย้อนหลังให้ (ไม่เทียบ)
    const got = s.createdAt ? m : omit(m, "createdAt");
    const d = diff(got, s);
    check(`store ${s.id}`, d === null, d);
  }

  /* ---------- เมนู ---------- */
  const menu = query<MenuItemRow>("select * from menu_items").map(mapMenuItem);
  check("menu: count", menu.length === seed.menu.length, `${menu.length} vs ${seed.menu.length}`);
  for (const s of seed.menu) {
    const m = menu.find((x) => x.id === s.id);
    if (!m) {
      check(`menu ${s.id} exists`, false);
      continue;
    }
    // เหมือน listMenu ใน mock: soldOut = ปิดขาย หรือ stock = 0 · ค่า false/ไม่มี = เหมือนกัน
    const expected = { ...s, soldOut: s.soldOut || s.stock === 0 || undefined, popular: s.popular || undefined, soldCount: s.soldCount ?? 0 };
    const got = s.createdAt ? m : omit(m, "createdAt");
    const d = diff(got, expected);
    check(`menu ${s.id}`, d === null, d);
  }
  for (const st of seed.stores) {
    const want = seed.menu.filter((m) => m.storeId === st.id).map((m) => m.id);
    const got = sortMenu(menu.filter((m) => m.storeId === st.id)).map((m) => m.id);
    check(`menu order of ${st.id} matches mock`, diff(got, want) === null, { got, want });
  }

  /* ---------- ตลาด ---------- */
  const listings = query<ListingRow>("select * from listings").map(mapListing).map((l) => ({ ...l, sellerId: back(l.sellerId) }));
  check("listings: count", listings.length === seed.listings.length, `${listings.length} vs ${seed.listings.length}`);
  for (const s of seed.listings) {
    const m = listings.find((x) => x.id === s.id);
    const d = m ? diff(m, { ...s, soldCount: s.soldCount ?? 0 }) : "missing";
    check(`listing ${s.id}`, d === null, d);
  }

  /* ---------- กิจกรรม ---------- */
  const actRows = query<ActivityRow>("select * from activities");
  const parts = query<{ activity_id: string; user_id: string }>("select activity_id, user_id from activity_participants");
  const activities = actRows.map((r) =>
    mapActivity(
      { ...r, host_id: back(r.host_id) },
      parts.filter((p) => p.activity_id === r.id).map((p) => back(p.user_id)),
    ),
  );
  for (const s of seed.activities) {
    const m = activities.find((x) => x.id === s.id);
    const d = m ? diff({ ...m, participantIds: [...m.participantIds].sort() }, { ...s, participantIds: [...s.participantIds].sort() }) : "missing";
    check(`activity ${s.id}`, d === null, d);
  }

  /* ---------- ของหาย ---------- */
  const lostFound = query<LostFoundRow>("select * from lost_found").map(mapLostFound).map((p) => ({ ...p, posterId: back(p.posterId) }));
  for (const s of seed.lostFound) {
    const m = lostFound.find((x) => x.id === s.id);
    const d = m ? diff(m, s) : "missing";
    check(`lost&found ${s.id}`, d === null, d);
  }

  /* ---------- หน้าร้าน ---------- */
  const frontRows = query<StorefrontRow>("select * from storefronts");
  const follows = query<{ follower_id: string; followee_id: string }>("select follower_id, followee_id from follows");
  for (const s of seed.storefronts) {
    const row = frontRows.find((r) => back(r.user_id) === s.userId);
    if (!row) {
      check(`storefront ${s.userId} exists`, false);
      continue;
    }
    const followerIds = follows.filter((f) => f.followee_id === row.user_id).map((f) => back(f.follower_id));
    const m = mapStorefront({ ...row, user_id: back(row.user_id) }, followerIds);
    const d = diff({ ...m, followerIds: [...m.followerIds].sort() }, { ...s, followerIds: [...s.followerIds].sort() });
    check(`storefront ${s.userId}`, d === null, d);
  }

  /* ---------- ลำดับรายการเหมือน mock ---------- */
  const ids = (xs: { id: string }[]) => xs.map((x) => x.id);
  const orderCheck = (name: string, got: string[], want: string[]) => check(`order: ${name}`, diff(got, want) === null, { got, want });
  orderCheck("listStores", ids(sortStores(stores)), ids(await mockData.listStores()));
  orderCheck("listListings", ids(sortListings(listings)), ids(await mockData.listListings()));
  orderCheck("listLostFound", ids(sortLostFound(lostFound)), ids(await mockData.listLostFound()));
  orderCheck(
    "listActivities",
    ids([...activities].sort((a, b) => a.startAt.localeCompare(b.startAt))),
    ids(await mockData.listActivities()),
  );

  /* ---------- ฟีดตลาด: ลำดับเหมือน mock ---------- */
  const profiles = query<{ id: string; joined_at: string }>("select id, joined_at from profiles");
  const joinedAt: MarketSource["joinedAt"] = {};
  for (const p of profiles) joinedAt[back(p.id)] = new Date(p.joined_at).toISOString();
  const sections: MarketSource["sections"] = {};
  for (const r of frontRows) if (r.sections && Object.keys(r.sections).length) sections[back(r.user_id)] = r.sections;
  const src: MarketSource = {
    listings,
    stores,
    menu: sortMenu(menu),
    joinedAt,
    sections,
    blockedUserIds: seed.session.blockedUserIds,
  };
  const cases: MarketQuery[] = [
    {},
    { sort: "popular" },
    { sort: "new" },
    { category: "snack" },
    { category: "drink", sort: "new" },
    { newSellers: true, sort: "new" },
    { sellerId: "u-ploy" },
    { sellerId: "u-june", sort: "new" },
    { limit: 5, sort: "popular" },
    { query: "คุกกี้" },
  ];
  for (const opts of cases) {
    const want = await mockData.listMarketItems(opts);
    const got = buildMarketItems(src, opts);
    check(`market order ${JSON.stringify(opts)}`, diff(got.map((i) => i.id), want.map((i) => i.id)) === null, {
      got: got.map((i) => i.id),
      want: want.map((i) => i.id),
    });
    const d = diff(got, want);
    check(`market items ${JSON.stringify(opts)} (all fields)`, d === null, d);
  }

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
}

void main();
