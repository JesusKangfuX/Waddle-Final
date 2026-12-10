/**
 * สร้าง supabase/seed.sql จากข้อมูลตัวอย่างของ frontend (lib/data/mock/seed.ts → createSeed())
 *
 *   TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts > supabase/seed.sql
 *
 * - เวลาทุกค่าออกเป็น "เทียบกับ now()" ข้อมูลจึงดูสดใหม่ทุกครั้งที่ `supabase db reset`
 *   · เวลาแบบ ago()/ahead() → now() + interval 'N seconds'
 *   · เวลาแบบ day(d, h, m) (นาฬิกาในวัน) → เที่ยงคืนวันนี้ตามเวลาไทย + d วัน h:m
 * - id ผู้ใช้ใน mock (u-me, u-ton, …) แมปเป็น uuid คงที่ (USER_UUID ด้านล่าง)
 * - งาน/ผู้ใช้ที่ mock อ้างถึงแต่ไม่มีตัวจริง (t-x1…t-x7, u-x1…u-x9) สร้างเป็น "ประวัติตัวอย่าง" เพื่อให้ FK ครบ
 * แก้ข้อมูลตัวอย่างที่ lib/data/mock/seed.ts แล้วรันสคริปต์นี้ใหม่ — อย่าแก้ seed.sql ด้วยมือ
 */
import { createSeed, DB_VERSION, ME_ID } from "../../lib/data/mock/seed";
import { USER_UUID } from "../../lib/data/supabase/seed-ids";

process.env.TZ = "Asia/Bangkok";

/* ------------------------------------------------------------------ */
/* id ผู้ใช้ → uuid คงที่                                               */
/* ------------------------------------------------------------------ */
// แมป id ผู้ใช้ mock → uuid อยู่ใน lib/data/supabase/seed-ids.ts (ใช้ร่วมกับ bridge.ts)

/* ------------------------------------------------------------------ */
/* เวลา                                                                 */
/* ------------------------------------------------------------------ */
// วินาที/มิลลิวินาทีไม่เป็นศูนย์ → แยกเวลาแบบ ago() (มีเศษ 17.123 วิ) ออกจาก day() (ลงตัว :00.000) ได้
const NOW = Math.floor(Date.now() / 60_000) * 60_000 + 17_123;
const BKK_OFFSET = 7 * 3600_000; // ไทยไม่มี DST
const bkkDayIndex = (ms: number) => Math.floor((ms + BKK_OFFSET) / 86_400_000);

function ts(iso: string | undefined | null): string {
  if (!iso) return "null";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) throw new Error(`bad timestamp ${iso}`);
  const local = new Date(t + BKK_OFFSET);
  if (local.getUTCSeconds() === 0 && local.getUTCMilliseconds() === 0) {
    const d = bkkDayIndex(t) - bkkDayIndex(NOW);
    const h = local.getUTCHours();
    const m = local.getUTCMinutes();
    return `((date_trunc('day', now() at time zone 'Asia/Bangkok') + interval '${d} days ${h} hours ${m} minutes') at time zone 'Asia/Bangkok')`;
  }
  const sec = Math.round(t - NOW) / 1000;
  return `(now() + interval '${sec} seconds')`;
}
const iso = (ms: number) => new Date(ms).toISOString();

/* ------------------------------------------------------------------ */
/* ค่า SQL                                                              */
/* ------------------------------------------------------------------ */
const str = (s: string | undefined | null) => (s === undefined || s === null ? "null" : `'${s.replace(/'/g, "''")}'`);
const num = (n: number | undefined | null) => (n === undefined || n === null ? "null" : String(n));
const bool = (b: boolean | undefined | null, dflt = false) => ((b ?? dflt) ? "true" : "false");
const jsonLit = (v: unknown) => (v === undefined || v === null ? "null" : `${str(JSON.stringify(v))}::jsonb`);
const textArr = (a: string[] | undefined) => (a && a.length ? `array[${a.map(str).join(", ")}]::text[]` : "'{}'::text[]");
/** id ผู้ใช้ mock หลายคน → uuid[] */
const uuidArr = (a: string[]) => (a.length ? `array[${a.map((x) => uid(x)).join(", ")}]::uuid[]` : "'{}'::uuid[]");
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

/** jsonb ที่มีค่าเวลาข้างใน → สร้างด้วย jsonb_build_object ให้เวลาเทียบกับ now() ด้วย */
function jsonExpr(v: unknown): string {
  if (v === undefined || v === null) return "'null'::jsonb";
  if (typeof v === "string") return ISO_RE.test(v) ? `to_jsonb(${ts(v)})` : `to_jsonb(${str(v)}::text)`;
  if (typeof v === "number" || typeof v === "boolean") return `to_jsonb(${v})`;
  if (Array.isArray(v)) return `jsonb_build_array(${v.map(jsonExpr).join(", ")})`;
  const entries = Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined);
  return `jsonb_build_object(${entries.map(([k, x]) => `${str(k)}, ${jsonExpr(x)}`).join(", ")})`;
}
const metaJson = (v: unknown) => (v === undefined || v === null ? "null" : jsonExpr(v));

const missingUsers = new Set<string>();
function uid(id: string | undefined | null): string {
  if (!id) return "null";
  const u = USER_UUID[id];
  if (!u) {
    missingUsers.add(id);
    return "null";
  }
  return `'${u}'::uuid`;
}

const out: string[] = [];
const emit = (s: string) => out.push(s);
function insert(table: string, cols: string[], rows: string[][], suffix = "") {
  if (!rows.length) return;
  for (const r of rows) if (r.length !== cols.length) throw new Error(`${table}: ${r.length} values for ${cols.length} columns`);
  emit(`insert into public.${table} (${cols.join(", ")}) values\n  ${rows.map((r) => `(${r.join(", ")})`).join(",\n  ")}${suffix ? `\n${suffix}` : ""};\n`);
}

/* ------------------------------------------------------------------ */
/* ข้อมูล                                                               */
/* ------------------------------------------------------------------ */
const db = createSeed(NOW);
// ฟรีแลนซ์ยังอยู่บน mock (lib/data/supabase/bridge.ts) → ไม่ลงฐาน: งาน kind=freelance + ห้องแชท/ข้อความ/รีวิว/เงิน/แจ้งเตือนที่ผูกกับงานเหล่านั้น
{
  const fl = new Set(db.tasks.filter((t) => t.kind === "freelance").map((t) => t.id));
  const flThreads = new Set(db.threads.filter((th) => th.gigId || (th.taskId && fl.has(th.taskId))).map((th) => th.id));
  db.tasks = db.tasks.filter((t) => !fl.has(t.id));
  db.threads = db.threads.filter((th) => !flThreads.has(th.id));
  db.messages = db.messages.filter((m) => !flThreads.has(m.threadId));
  db.reviews = db.reviews.filter((r) => !fl.has(r.taskId));
  db.wallet = db.wallet.filter((w) => !w.taskId || !fl.has(w.taskId));
  db.notifications = db.notifications.filter((n) => ![...fl].some((id) => (n.href ?? "").includes(id)) && ![...flThreads].some((id) => (n.href ?? "").includes(id)));
  db.session.pinnedThreadIds = db.session.pinnedThreadIds.filter((id) => !flThreads.has(id));
}
const minAgo = (m: number) => iso(NOW - m * 60_000);
const problems: string[] = [];

// ตรวจยอดเงินของทุกงาน
for (const t of db.tasks) {
  if (t.itemsTotal + t.fee !== t.total) problems.push(`task ${t.id}: itemsTotal ${t.itemsTotal} + fee ${t.fee} ≠ total ${t.total}`);
  const sum = t.items.reduce((s, i) => s + i.price * i.qty, 0);
  if (sum !== t.itemsTotal) problems.push(`task ${t.id}: sum(items) ${sum} ≠ itemsTotal ${t.itemsTotal} (kept itemsTotal)`);
}

/* ---------- งานที่ mock อ้างถึงแต่ไม่มีตัวจริง → ประวัติตัวอย่าง ---------- */
type Placeholder = { requester: string; ant: string; status: "released" | "cancelled"; title: string; kind: "custom" | "parcel"; fee: number; endMinAgo: number; point: string };
const PLACEHOLDER_TASKS: Record<string, Placeholder> = {
  // รีวิวหลังจบงาน (rv-2..rv-5)
  "t-x1": { requester: "u-ploy", ant: "u-ton", status: "released", title: "ฝากซื้อข้าวกล่อง (ประวัติ)", kind: "custom", fee: 20, endMinAgo: 60 * 80 + 5, point: "pp-library" },
  "t-x2": { requester: "u-nut", ant: "u-ton", status: "released", title: "ฝากซื้อชาไทย (ประวัติ)", kind: "custom", fee: 15, endMinAgo: 60 * 140 + 5, point: "pp-gym" },
  "t-x3": { requester: "u-nut", ant: ME_ID, status: "released", title: "ฝากซื้อขนม (ประวัติ)", kind: "custom", fee: 15, endMinAgo: 60 * 200 + 5, point: "pp-lecture" },
  "t-x4": { requester: "u-bank", ant: ME_ID, status: "released", title: "ฝากซื้อน้ำดื่ม (ประวัติ)", kind: "custom", fee: 10, endMinAgo: 60 * 300 + 5, point: "pp-canteen" },
  // รายการในกระเป๋าเงินของ "ฟ้า" (w-2..w-4) — ยอดเท่ากับ amount ในกระเป๋า
  "t-x5": { requester: "u-nut", ant: ME_ID, status: "released", title: "ส่งพัสดุให้นัท", kind: "parcel", fee: 20, endMinAgo: 60 * 26, point: "pp-dorm" },
  "t-x6": { requester: "u-ploy", ant: ME_ID, status: "released", title: "ข้าวมันไก่ 2 กล่อง", kind: "custom", fee: 12, endMinAgo: 60 * 50, point: "pp-library" },
  "t-x7": { requester: "u-may", ant: ME_ID, status: "cancelled", title: "งานที่ถูกยกเลิก (ประวัติ)", kind: "custom", fee: 10, endMinAgo: 60 * 72, point: "pp-library" },
};
const taskIds = new Set(db.tasks.map((t) => t.id));
const referencedTaskIds = [...db.reviews.map((r) => r.taskId), ...db.wallet.map((w) => w.taskId)];
for (const id of referencedTaskIds) {
  if (!taskIds.has(id) && !PLACEHOLDER_TASKS[id]) problems.push(`task ${id} referenced but not defined (add to PLACEHOLDER_TASKS)`);
}
const placeholders = Object.entries(PLACEHOLDER_TASKS).filter(([id]) => referencedTaskIds.includes(id) && !taskIds.has(id));
const pointName = (id: string) => db.pickupPoints.find((p) => p.id === id)?.name ?? id;

/* ---------- ผู้ใช้ ---------- */
const meUser = db.me;
const knownUsers = db.users;
const phantomIds = Object.keys(USER_UUID).filter((id) => !knownUsers.some((u) => u.id === id));
const slug = (id: string) => id.replace(/^u-/, "");
const emailOf = (id: string) => (id === ME_ID ? meUser.email : USER_UUID[id] && phantomIds.includes(id) ? `${slug(id)}.demo@example.com` : `${slug(id)}.demo@mail.kmutt.ac.th`);
const nameOf = (id: string) => knownUsers.find((u) => u.id === id)?.name ?? `ผู้ใช้ตัวอย่าง ${slug(id)}`;
const studentIdOf = (id: string, i: number) => (id === ME_ID ? meUser.account.studentId : id === "u-admin" ? undefined : `660705000${String(i + 1).padStart(2, "0")}`);

/** --reset: เขียน supabase/reset-demo.sql = ล้างข้อมูลแอปทั้งหมด (เก็บบัญชีผู้ใช้) แล้วโหลดข้อมูลตัวอย่างใหม่ */
/** --function: เขียน migration ของฟังก์ชัน public.demo_reset() = เนื้อเดียวกับ --reset แต่เรียกผ่าน service role ได้ (สคริปต์ทดสอบ/เช้าวันนำเสนอ) */
const AS_FUNCTION = process.argv.includes("--function");
const RESET = process.argv.includes("--reset") || AS_FUNCTION;
const RESET_NOTE = `-- ⚠ ไฟล์รีเซ็ตเดโม: ล้างข้อมูลแอปทุกตารางใน public ยกเว้น profiles/accounts/user_prefs แล้วโหลดข้อมูลตัวอย่างใหม่ (เวลาสดตาม now())
--   บัญชีผู้ใช้ทุกคน (auth.users) อยู่ครบ · บัญชีตัวอย่างกลับเป็นค่าเริ่มต้น · ไฟล์ใน Storage ไม่ถูกลบ
--   ใช้ก่อนนำเสนอ: วางทั้งไฟล์ใน Supabase Dashboard → SQL Editor แล้วกด Run (ทั้งไฟล์เป็น transaction เดียว ล้มก็ไม่เสียอะไร)
--   สร้างใหม่: TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts --reset > supabase/reset-demo.sql`;
const RESET_SQL = `
-- ล้างข้อมูลแอป (ทุกตารางใน public ยกเว้นบัญชีผู้ใช้) — หาเองจาก catalog ตารางใหม่ที่เพิ่มทีหลังจึงโดนล้างด้วย
do $reset$
declare v_tables text;
begin
  select string_agg(format('public.%I', c.relname), ', ' order by c.relname) into v_tables
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname not in ('profiles', 'accounts', 'user_prefs');
  execute 'truncate table ' || v_tables || ' restart identity cascade';
end $reset$;
update public.user_prefs set pinned_thread_ids = '{}' where pinned_thread_ids <> '{}';
`;

/* ================================================================== */
/* เขียน SQL                                                           */
/* ================================================================== */
emit(`-- Waddle · ข้อมูลตัวอย่าง (สร้างอัตโนมัติ — อย่าแก้ด้วยมือ)
-- ต้นฉบับ: lib/data/mock/seed.ts (DB_VERSION ${DB_VERSION}) · สร้างใหม่: TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts > supabase/seed.sql
${RESET ? RESET_NOTE : "-- เวลาทั้งหมดเทียบกับ now() ตอนโหลด · ใช้กับฐานข้อมูลใหม่หลัง migrations (supabase db reset) · รันซ้ำบนฐานที่มีข้อมูลแล้วให้ใช้ reset-demo.sql"}
--
-- id ผู้ใช้ใน mock → uuid
${Object.entries(USER_UUID)
  .map(([k, v]) => `--   ${k.padEnd(8)} ${v}  ${nameOf(k)}${phantomIds.includes(k) ? " (ผู้ใช้ประกอบฉาก)" : ""}`)
  .join("\n")}
--
-- งานประวัติตัวอย่างที่เพิ่มเพื่อให้ FK ครบ (mock อ้างถึงใน reviews/wallet แต่ไม่มีตัวงาน):
${placeholders.map(([id, p]) => `--   ${id}  ${p.title} · ${p.status}`).join("\n")}

begin;
${RESET ? RESET_SQL : ""}`);

/* ---------- auth.users (trigger ใน migration 300 สร้าง profiles/accounts/user_prefs ให้) ---------- */
emit("-- ผู้ใช้ (auth.users ก่อน แล้ว upsert profiles/accounts/user_prefs ทับค่าที่ trigger สร้าง)");
emit(
  `insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, raw_app_meta_data, created_at) values\n  ${Object.keys(USER_UUID)
    .map((id) => {
      const u = knownUsers.find((x) => x.id === id);
      const joined = u?.joinedAt ?? minAgo(60 * 24 * 30);
      return `(${uid(id)}, ${str(emailOf(id))}, ${phantomIds.includes(id) ? "null" : ts(joined)}, ${jsonLit({ name: nameOf(id) })}, ${jsonLit({ provider: "email", providers: ["email"] })}, ${ts(joined)})`;
    })
    .join(",\n  ")}\non conflict (id) do nothing;\n`,
);

insert(
  "profiles",
  ["id", "name", "faculty", "year", "tone", "bio", "avatar", "rating", "review_count", "ant_jobs_done", "requests_done", "verified", "is_admin", "joined_at", "username"],
  Object.keys(USER_UUID).map((id) => {
    const u = knownUsers.find((x) => x.id === id);
    if (!u)
      return [uid(id), str(nameOf(id)), "''", "null", "'ink'", "null", "null", "0", "0", "0", "0", "false", "false", ts(minAgo(60 * 24 * 30)), "null"];
    return [
      uid(id), str(u.name), str(u.faculty), num(u.year), str(u.tone), str(u.bio), str(u.avatar), num(u.rating), num(u.reviewCount),
      num(u.antJobsDone), num(id === ME_ID ? meUser.requestsDone : 0), bool(u.verified), bool(id === "u-admin"), ts(u.joinedAt), str(u.username),
    ];
  }),
  `on conflict (id) do update set name = excluded.name, faculty = excluded.faculty, year = excluded.year, tone = excluded.tone, bio = excluded.bio,
  avatar = excluded.avatar, rating = excluded.rating, review_count = excluded.review_count, ant_jobs_done = excluded.ant_jobs_done,
  requests_done = excluded.requests_done, verified = excluded.verified, is_admin = excluded.is_admin, joined_at = excluded.joined_at, username = excluded.username`,
);

insert(
  "accounts",
  ["user_id", "type", "email", "email_verified", "phone", "student_id", "student_card", "id_card", "linked_google", "linked_facebook", "consent_at"],
  Object.keys(USER_UUID).map((id, i) => {
    const u = knownUsers.find((x) => x.id === id);
    // x9 = บัญชีเดโม "คนนอก" (/api/auth/demo) → เข้าด้วย Facebook แล้ว เหมือนในโหมด mock จึงทำขั้น "ยืนยันบัตรประชาชน" ต่อได้
    if (!u) return [uid(id), "'external'", str(emailOf(id)), "false", "null", "null", "'none'", "'none'", "false", id === "u-x9" ? "true" : "false", "null"];
    const acc = id === ME_ID ? meUser.account : undefined;
    return [
      uid(id), str(acc?.type ?? "kmutt"), str(emailOf(id)), "true", str(id === ME_ID ? meUser.phone : u.phone), str(studentIdOf(id, i)),
      str(acc?.studentCard ?? (u.verified ? "approved" : "none")), str(acc?.idCard ?? "none"), bool(acc?.linked.google), bool(acc?.linked.facebook), "null",
    ];
  }),
  `on conflict (user_id) do update set type = excluded.type, email = excluded.email, email_verified = excluded.email_verified, phone = excluded.phone,
  student_id = excluded.student_id, student_card = excluded.student_card, id_card = excluded.id_card, linked_google = excluded.linked_google,
  linked_facebook = excluded.linked_facebook, consent_at = excluded.consent_at`,
);

const s = db.session;
const nick: Record<string, string> = {};
for (const [k, v] of Object.entries(s.nicknames)) {
  const u = USER_UUID[k];
  if (!u) missingUsers.add(k);
  else nick[u] = v;
}
insert(
  "user_prefs",
  ["user_id", "role", "ant_online", "pinned_thread_ids", "nicknames", "evolution", "favorite_store_ids", "favorite_item_ids"],
  Object.keys(USER_UUID).map((id) =>
    id === ME_ID
      ? [uid(id), str(s.role), bool(s.antOnline), textArr(s.pinnedThreadIds), jsonLit(nick), jsonLit(s.evolution ?? null), textArr(db.favoriteStoreIds ?? []), textArr(db.favoriteItemIds ?? [])]
      : [uid(id), "'user'", "false", "'{}'::text[]", "'{}'::jsonb", "null", "'{}'::text[]", "'{}'::text[]"],
  ),
  `on conflict (user_id) do update set role = excluded.role, ant_online = excluded.ant_online, pinned_thread_ids = excluded.pinned_thread_ids,
  nicknames = excluded.nicknames, evolution = excluded.evolution, favorite_store_ids = excluded.favorite_store_ids, favorite_item_ids = excluded.favorite_item_ids`,
);

insert("user_blocks", ["user_id", "blocked_id"], s.blockedUserIds.map((b) => [uid(ME_ID), uid(b)]));

/* ---------- สถานที่ ร้าน เมนู ---------- */
emit("-- จุดนัดรับ ร้าน เมนู รอบสั่งรวม ตะกร้า");
insert(
  "pickup_points",
  ["id", "name", "area", "hint", "map_x", "map_y", "is_example", "owner_id", "seed_order"],
  db.pickupPoints.map((p, i) => [str(p.id), str(p.name), str(p.area), str(p.hint), num(p.mapX), num(p.mapY), bool(p.isExample), uid(p.ownerId), num(i + 1)]),
);

// ร้านตัวอย่างที่ไม่มีวันเปิดร้าน → เก่ากว่าเกณฑ์ "ร้านมือใหม่" (เหมือน mock ที่ถือว่าไม่ใช่ร้านใหม่)
const OLD_SHOP = minAgo(60 * 24 * 400);
const storeCreated = (id: string) => db.stores.find((st) => st.id === id)?.createdAt ?? OLD_SHOP;
insert(
  "stores",
  ["id", "name", "category", "tagline", "location", "rating", "rating_count", "eta_min", "fee", "distance_m", "is_open", "open_hours", "tone", "is_example", "owner_id", "homemade", "preorder", "delivery", "pickup_point_id", "allergens", "created_at", "photo", "canteen", "counter_emoji", "staff_ids", "host_id", "logo", "banner", "seed_order"],
  db.stores.map((st, i) => [
    str(st.id), str(st.name), str(st.category), str(st.tagline), str(st.location), num(st.rating), num(st.ratingCount), num(st.etaMin), num(st.fee),
    num(st.distanceM), bool(st.isOpen), str(st.openHours), str(st.tone), bool(st.isExample), uid(st.ownerId), bool(st.homemade), bool(st.preorder),
    str(st.delivery), str(st.pickupPointId), str(st.allergens), ts(st.createdAt ?? OLD_SHOP),
    str(st.photo), str(st.canteen), str(st.counterEmoji), uuidArr(st.staffIds ?? []), uid(st.hostId), str(st.logo), str(st.banner), num(i + 1),
  ]),
);
insert(
  "menu_items",
  ["id", "store_id", "name", "description", "price", "section", "art", "popular", "sold_out", "option_groups", "stock", "allergens", "sold_count", "created_at", "pic", "custom", "photo", "seed_order"],
  db.menu.map((m, i) => [
    str(m.id), str(m.storeId), str(m.name), str(m.description), num(m.price), str(m.section), str(m.art), bool(m.popular), bool(m.soldOut),
    jsonLit(m.optionGroups), num(m.stock), str(m.allergens), num(m.soldCount ?? 0), ts(m.createdAt ?? storeCreated(m.storeId)),
    m.pic ? jsonLit(m.pic) : "null", bool(m.custom), str(m.photo), num(i + 1),
  ]),
);
insert(
  "order_rounds",
  ["id", "store_id", "ant_id", "depart_at", "slots_left", "pickup_point_id", "fee_share"],
  db.rounds.map((r) => [str(r.id), str(r.storeId), uid(r.antId), ts(r.departAt), num(r.slotsLeft), str(r.pickupPointId), num(r.feeShare)]),
);
insert(
  "carts",
  ["user_id", "store_id", "lines", "pickup_point_id", "round_id"],
  [[uid(ME_ID), str(db.cart.storeId), jsonLit(db.cart.lines), str(db.cart.pickupPointId), str(db.cart.roundId)]],
);

/* ---------- ตลาด กิจกรรม ของหาย ---------- */
emit("-- ตลาด กิจกรรม ของหาย");
insert(
  "listings",
  ["id", "seller_id", "title", "price", "condition", "category", "description", "pickup_point_id", "tone", "created_at", "status", "sold_count", "art", "is_example"],
  db.listings.map((l) => [
    str(l.id), uid(l.sellerId), str(l.title), num(l.price), str(l.condition), str(l.category), str(l.description), str(l.pickupPointId), str(l.tone),
    ts(l.createdAt), str(l.status), num(l.soldCount ?? 0), str(l.art), bool(l.isExample),
  ]),
);
insert(
  "activities",
  ["id", "host_id", "title", "category", "start_at", "place", "capacity", "description", "is_example", "poster", "deadline", "team_size", "prize", "days", "link", "level", "subject", "bring"],
  db.activities.map((a) => [
    str(a.id), uid(a.hostId), str(a.title), str(a.category), ts(a.startAt), str(a.place), num(a.capacity), str(a.description), bool(a.isExample),
    str(a.poster), ts(a.deadline), num(a.teamSize), str(a.prize), num(a.days), str(a.link), str(a.level), str(a.subject), str(a.bring),
  ]),
);
insert(
  "activity_participants",
  ["activity_id", "user_id"],
  db.activities.flatMap((a) => [...new Set(a.participantIds)].map((p) => [str(a.id), uid(p)])),
);
insert(
  "lost_found",
  ["id", "type", "title", "description", "place", "at", "poster_id", "valuable", "category", "status", "is_example"],
  db.lostFound.map((p) => [str(p.id), str(p.type), str(p.title), str(p.description), str(p.place), ts(p.at), uid(p.posterId), bool(p.valuable), str(p.category), str(p.status), bool(p.isExample)]),
);

/* ---------- ฟรีแลนซ์: บริการ (migration 20261210000900) ---------- */
emit("-- ฟรีแลนซ์: บริการ");
/** id ผู้ใช้ใน jsonb (รีวิวตัวอย่าง) → uuid ตรง ๆ ให้หน้าจอค้นชื่อผู้รีวิวจากฐานจริงได้ */
const rawUuid = (id: string) => {
  const u = USER_UUID[id];
  if (!u) missingUsers.add(id);
  return u ?? id;
};
insert(
  "gigs",
  ["id", "owner_id", "category", "custom_type", "tags", "mode", "area", "title", "summary", "description", "emoji", "tone", "min_price", "days", "includes",
    "recent_prices", "portfolio", "reviews", "rating", "orders_done", "response_hours", "status", "is_example", "created_at", "updated_at"],
  db.gigs.map((g) => [
    str(g.id), uid(g.ownerId), str(g.category), str(g.customType), textArr(g.tags), str(g.mode), str(g.area), str(g.title), str(g.summary), str(g.description),
    str(g.emoji), str(g.tone), num(g.minPrice), num(g.days), textArr(g.includes),
    g.recentPrices && g.recentPrices.length ? `array[${g.recentPrices.join(", ")}]::integer[]` : "'{}'::integer[]",
    jsonExpr(g.portfolio ?? []), jsonExpr((g.reviews ?? []).map((r) => ({ ...r, fromId: rawUuid(r.fromId) }))),
    num(g.rating), num(g.ordersDone), num(g.responseHours), str(g.status ?? "active"), bool(g.isExample), ts(g.createdAt), ts(g.createdAt),
  ]),
);

/* ---------- ฟรีแลนซ์: โพสต์หาฟรีแลนซ์ + ข้อเสนอ (migration 20261210001500) ---------- */
emit("-- ฟรีแลนซ์: โพสต์หาฟรีแลนซ์ + ข้อเสนอ");
insert(
  "job_posts",
  ["id", "requester_id", "category", "custom_type", "mode", "place", "meet_at", "title", "detail", "references_text", "answers", "budget_range", "fixed_price",
    "due_days", "status", "created_at", "edited_at", "expires_at"],
  db.jobPosts.map((j) => [
    str(j.id), uid(j.requesterId), str(j.category), str(j.customType), str(j.mode), str(j.place), ts(j.meetAt), str(j.title), str(j.detail), str(j.references),
    jsonLit(j.answers), str(j.budgetRange), num(j.fixedPrice), num(j.dueDays), str(j.status), ts(j.createdAt), ts(j.editedAt), ts(j.expiresAt),
  ]),
);
insert(
  "proposals",
  ["id", "job_id", "freelancer_id", "price", "days", "scope", "revisions", "milestones", "message", "gig_id", "quick", "status", "created_at"],
  db.proposals.map((p) => [
    str(p.id), str(p.jobId), uid(p.freelancerId), num(p.price), num(p.days), textArr(p.scope), num(p.revisions), jsonLit(p.milestones), str(p.message),
    str(p.gigId), bool(p.quick), str(p.status), ts(p.createdAt),
  ]),
);

/* ---------- งาน ---------- */
emit("-- งาน (thread/request/offer ใส่ทีหลัง เพราะอ้างถึงกันเป็นวง)");
const taskCols = ["id", "kind", "title", "status", "created_at", "updated_at", "requester_id", "ant_id", "store_id", "listing_id", "round_id", "pickup_label", "pickup_point_id", "dropoff_label", "dropoff_point_id", "items_total", "fee", "handoff_photo", "expires_at", "closed_reason", "note", "eta_min", "laundry", "library", "parcel", "gift",
  "open_price", "was_open_price", "suggested_fee", "request_category", "print", "edited_at", "handoff", "auto_release_at", "auto_released"];
const taskRows = db.tasks.map((t) => [
  str(t.id), str(t.kind), str(t.title), str(t.status), ts(t.createdAt), ts(t.timeline.at(-1)?.at ?? t.createdAt), uid(t.requesterId), uid(t.antId),
  str(t.storeId), str(t.listingId), str(t.roundId), str(t.pickup.label), str(t.pickup.pointId), str(t.dropoff.label), str(t.dropoff.pointId),
  num(t.itemsTotal), num(t.fee), str(t.handoffPhoto), ts(t.expiresAt), str(t.closedReason), str(t.note), num(t.etaMin),
  metaJson(t.laundry), metaJson(t.library), metaJson(t.parcel), metaJson(t.gift),
  bool(t.openPrice), bool(t.wasOpenPrice), num(t.suggestedFee), str(t.requestCategory), metaJson(t.print), ts(t.editedAt), str(t.handoff), ts(t.autoReleaseAt), bool(t.autoReleased),
]);
type PhEvent = { status: string; at: string };
const phEvents: Record<string, PhEvent[]> = {};
for (const [id, p] of placeholders) {
  const steps = p.status === "released" ? ["open", "awaiting_payment", "paid", "in_progress", "delivered", "released"] : ["open", "awaiting_payment", "paid", "cancelled"];
  const start = p.endMinAgo + (steps.length - 1) * 6;
  phEvents[id] = steps.map((st, i) => ({ status: st, at: minAgo(start - i * 6) }));
  const created = phEvents[id][0].at;
  taskRows.push([
    str(id), str(p.kind), str(p.title), str(p.status), ts(created), ts(phEvents[id].at(-1)!.at), uid(p.requester), uid(p.ant), "null", "null", "null",
    str(pointName(p.point)), str(p.point), str(pointName(p.point)), str(p.point), "0", num(p.fee), p.status === "released" ? "'demo-photo'" : "null",
    "null", p.status === "cancelled" ? "'คนฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)'" : "null", "null", "null", "null", "null",
    p.kind === "parcel" ? metaJson({ size: "M", fragile: false }) : "null", "null",
    "false", "false", "null", "null", "null", "null", "null", "null", "false",
  ]);
}
insert("tasks", taskCols, taskRows);

insert(
  "task_bids",
  ["id", "task_id", "ant_id", "fee", "message", "at", "status"],
  db.tasks.flatMap((t) => (t.bids ?? []).map((b) => [str(b.id), str(t.id), uid(b.antId), num(b.fee), str(b.message), ts(b.at), str(b.status)])),
);

const phoneOf = (id: string) => (id === ME_ID ? meUser.phone : knownUsers.find((u) => u.id === id)?.phone ?? "");
insert(
  "task_private",
  ["task_id", "contact_phone", "dropoff_detail"],
  [
    ...db.tasks.map((t) => [str(t.id), str(t.contactPhone), str(t.dropoff.privateDetail)]),
    ...placeholders.map(([id, p]) => [str(id), str(phoneOf(p.requester)), "null"]),
  ],
);
insert(
  "task_items",
  ["task_id", "position", "name", "qty", "price", "detail"],
  [
    ...db.tasks.flatMap((t) => t.items.map((i, k) => [str(t.id), num(k + 1), str(i.name), num(i.qty), num(i.price), str(i.detail)])),
    ...placeholders.map(([id, p]) => [str(id), "1", str(p.title.replace(/ \(ประวัติ\)$/, "")), "1", "0", "null"]),
  ],
);
insert(
  "task_events",
  ["task_id", "status", "at"],
  [
    ...db.tasks.flatMap((t) => t.timeline.map((e) => [str(t.id), str(e.status), ts(e.at)])),
    ...placeholders.flatMap(([id]) => phEvents[id].map((e) => [str(id), str(e.status), ts(e.at)])),
  ],
);
insert(
  "runner_changes",
  ["task_id", "ant_id", "at", "by", "reason", "note"],
  db.tasks.flatMap((t) => (t.runnerHistory ?? []).map((h) => [str(t.id), uid(h.antId), ts(h.at), str(h.by), str(h.reason), str(h.note)])),
);
insert(
  "disputes",
  ["task_id", "reason", "detail", "opened_at", "opened_by", "resolution", "resolved_at"],
  db.tasks.filter((t) => t.dispute).map((t) => [str(t.id), str(t.dispute!.reason), str(t.dispute!.detail), ts(t.dispute!.openedAt), uid(t.dispute!.openedBy), str(t.dispute!.resolution), ts(t.dispute!.resolvedAt)]),
);
const allReviews = [...db.reviews];
for (const t of db.tasks) if (t.review && !allReviews.some((r) => r.id === t.review!.id)) allReviews.push(t.review);
insert(
  "reviews",
  ["id", "task_id", "from_id", "to_id", "rating", "comment", "at"],
  allReviews.map((r) => [str(r.id), str(r.taskId), uid(r.fromId), uid(r.toId), num(r.rating), str(r.comment), ts(r.at)]),
);
insert(
  "wallet_entries",
  ["id", "user_id", "task_id", "label", "amount", "kind", "at"],
  db.wallet.map((w) => [str(w.id), uid(ME_ID), str(w.taskId), str(w.label), num(w.amount), str(w.kind), ts(w.at)]),
);
insert(
  "credit_entries",
  ["id", "user_id", "label", "amount", "bank", "at"],
  db.creditLog.map((c) => [str(c.id), uid(ME_ID), str(c.label), num(c.amount), str(c.bank), ts(c.at)]),
);
/* ---------- เหรียญ Waddle + คูปอง (migration 20261210002600) ---------- */
insert(
  "coin_entries",
  ["id", "user_id", "label", "amount", "kind", "at"],
  db.rewards.log.map((c) => [str(c.id), uid(ME_ID), str(c.label), num(c.amount), "'seed'", ts(c.at)]),
);
insert(
  "user_coupons",
  ["id", "user_id", "kind", "amount", "label", "cost", "at", "expires_at", "used_at"],
  db.rewards.coupons.map((c) => [str(c.id), uid(ME_ID), str(c.kind), num(c.amount), str(c.label), num(c.cost), ts(c.at), ts(c.expiresAt), ts(c.usedAt)]),
);
insert(
  "payouts",
  ["id", "user_id", "scope", "amount", "bank", "store_id", "at"],
  db.payouts.map((p) => [str(p.id), uid(ME_ID), str(p.scope), num(p.amount), str(p.bank), str(p.storeId), ts(p.at)]),
);


/* ---------- ประกาศขอยืม แชท ข้อเสนอ ข้อความ ---------- */
emit("-- ประกาศขอยืม ห้องแชท ข้อเสนอ ข้อความ");
insert(
  "service_requests",
  ["id", "requester_id", "category", "title", "detail", "place_label", "place_point_id", "urgency", "created_at", "opened_at", "expires_at", "budget", "status", "moderation", "task_id"],
  db.requests.map((r) => [
    str(r.id), uid(r.requesterId), str(r.category), str(r.title), str(r.detail), str(r.place.label), str(r.place.pointId), str(r.urgency), ts(r.createdAt),
    ts(r.openedAt), ts(r.expiresAt), num(r.budget), str(r.status), jsonLit(r.moderation), str(r.taskId),
  ]),
);

// ข้อความที่เวลาเท่ากันในห้องเดียวกัน (เช่น ข้อความระบบ + การ์ดข้อเสนอ) → เลื่อนอันก่อนหน้าถอยไป 1 วิ ให้ลำดับคงเดิม
const msgAt = new Map<string, number>();
for (const th of db.threads) {
  const ms = db.messages.filter((m) => m.threadId === th.id);
  const times = ms.map((m) => Date.parse(m.at));
  for (let i = times.length - 2; i >= 0; i--) if (times[i] >= times[i + 1]) times[i] = times[i + 1] - 1000;
  ms.forEach((m, i) => msgAt.set(m.id, times[i]));
}
for (const m of db.messages) if (!msgAt.has(m.id)) problems.push(`message ${m.id} belongs to unknown thread ${m.threadId}`);

insert(
  "chat_threads",
  ["id", "task_id", "listing_id", "request_id", "lost_found_id", "title", "created_at", "last_message", "last_at", "activity_id"],
  db.threads.map((th) => {
    const first = db.messages.filter((m) => m.threadId === th.id).map((m) => msgAt.get(m.id)!);
    const created = first.length ? Math.min(...first) : Date.parse(th.lastAt);
    return [str(th.id), str(th.taskId), str(th.listingId), str(th.requestId), "null" /* ChatThread ไม่มี lostFoundId ใน types.ts */, str(th.title), ts(iso(created)), str(th.lastMessage), ts(th.lastAt), str(th.activityId)];
  }),
);

// last_read_at ของ "ฟ้า" ตั้งให้จำนวนข้อความที่ยังไม่อ่าน = unread ใน mock (นับข้อความของคนอื่น รวม/ไม่รวมข้อความระบบก็ได้เท่ากัน)
const memberRows: string[][] = [];
for (const th of db.threads) {
  const msgs = db.messages
    .filter((m) => m.threadId === th.id)
    .map((m) => ({ ...m, t: msgAt.get(m.id)! }))
    .sort((a, b) => a.t - b.t);
  for (const p of [...new Set(th.participantIds)]) {
    let readAt = Math.max(Date.parse(th.lastAt), ...msgs.map((m) => m.t));
    if (p === ME_ID && th.unread > 0) {
      const fromOthers = msgs.filter((m) => m.senderId !== ME_ID && m.senderId !== "system");
      const nth = fromOthers[fromOthers.length - th.unread];
      if (!nth) problems.push(`thread ${th.id}: unread ${th.unread} but only ${fromOthers.length} messages from others`);
      else {
        readAt = nth.t - 500;
        const after = msgs.filter((m) => m.t > readAt && m.senderId !== ME_ID);
        if (after.length !== th.unread) problems.push(`thread ${th.id}: unread would be ${after.length} incl. system messages, mock says ${th.unread}`);
      }
    }
    memberRows.push([str(th.id), uid(p), ts(iso(readAt))]);
  }
}
insert("thread_members", ["thread_id", "user_id", "last_read_at"], memberRows);

insert(
  "offers",
  ["id", "request_id", "ant_id", "price", "eta_min", "message", "status", "created_at", "thread_id"],
  db.offers.map((o) => [str(o.id), str(o.requestId), uid(o.antId), num(o.price), num(o.etaMin), str(o.message), str(o.status), ts(o.createdAt), str(o.threadId)]),
);
insert(
  "messages",
  ["id", "thread_id", "sender_id", "text", "at", "offer_id", "voice_path", "voice_duration"],
  db.messages.map((m) => [
    str(m.id), str(m.threadId), m.senderId === "system" ? "null" : uid(m.senderId), str(m.text), ts(iso(msgAt.get(m.id) ?? Date.parse(m.at))),
    str(m.offerId), "null", num(m.voice ? Math.max(1, Math.min(60, Math.round(m.voice.durationSec))) : undefined),
  ]),
);

emit("-- เชื่อมงาน ↔ ห้องแชท/คำขอ/ข้อเสนอ");
for (const t of db.tasks) {
  if (t.threadId || t.requestId || t.offerId)
    emit(`update public.tasks set thread_id = ${str(t.threadId)}, request_id = ${str(t.requestId)}, offer_id = ${str(t.offerId)} where id = ${str(t.id)};`);
}
for (const r of db.requests) if (r.acceptedOfferId) emit(`update public.service_requests set accepted_offer_id = ${str(r.acceptedOfferId)} where id = ${str(r.id)};`);
emit("");

/* ---------- แจ้งเตือน รายงาน บันทึกคัดกรอง ---------- */
emit("-- แจ้งเตือน รายงาน บันทึกการคัดกรอง");
insert(
  "notifications",
  ["id", "user_id", "kind", "title", "body", "at", "read", "href"],
  db.notifications.map((n) => [str(n.id), uid(ME_ID), str(n.kind), str(n.title), str(n.body), ts(n.at), bool(n.read), str(n.href)]),
);
insert(
  "reports",
  ["id", "reporter_id", "target_type", "target_id", "reason", "detail", "at", "status"],
  db.reports.map((r) => {
    let target = r.target.id;
    if (r.target.type === "user") {
      if (!USER_UUID[target]) missingUsers.add(target);
      target = USER_UUID[target] ?? target;
    }
    return [str(r.id), uid(r.reporterId), str(r.target.type), str(target), str(r.reason), str(r.detail), ts(r.at), str(r.status)];
  }),
);
insert(
  "moderation_log",
  ["id", "at", "user_id", "where_label", "excerpt", "reasons", "categories", "source"],
  db.moderationLog.map((m) => [str(m.id), ts(m.at), uid(m.userId), str(m.where), str(m.excerpt), textArr(m.reasons), textArr(m.categories), "'rules'"]),
);

/* ---------- หน้าร้าน ผู้ติดตาม รีวิวโปรไฟล์ ---------- */
emit("-- หน้าร้าน ผู้ติดตาม รีวิวโปรไฟล์");
insert(
  "storefronts",
  ["user_id", "theme", "banner_image", "headline", "pinned_ids", "sections", "base_followers", "updated_at"],
  db.storefronts.map((sf) => [uid(sf.userId), str(sf.theme), str(sf.bannerImage), str(sf.headline), textArr(sf.pinnedIds), jsonLit(sf.sections ?? {}), num(sf.baseFollowers), ts(sf.updatedAt)]),
);
insert(
  "follows",
  ["follower_id", "followee_id"],
  db.storefronts.flatMap((sf) => [...new Set(sf.followerIds)].map((f) => [uid(f), uid(sf.userId)])),
);
insert(
  "profile_reviews",
  ["id", "to_id", "from_id", "rating", "comment", "tags", "at"],
  db.profileReviews.filter((r) => r.source === "profile").map((r) => [str(r.id), uid(r.toId), uid(r.fromId), num(r.rating), str(r.comment), textArr(r.tags), ts(r.at)]),
);
for (const r of db.profileReviews) if (r.source !== "profile") problems.push(`profileReview ${r.id} has source ${r.source} (not inserted; task reviews live in reviews)`);

/* ---------- Supabase Auth (GoTrue) จริง ----------
 * GoTrue อ่านคอลัมน์ token เป็น string (NULL ทำให้ล็อกอิน/ส่งลิงก์ไม่ได้) และต้องมี identity ของ provider email
 * stub ในเครื่อง (supabase/tests/_supabase_stub.sql) ไม่มีคอลัมน์/ตารางเหล่านี้ จึงเช็กก่อนทุกครั้ง */
emit(`-- Supabase Auth (GoTrue) จริง: aud/role/instance_id + token ว่างแทน NULL + identity ของ email (ข้ามเองถ้าไม่มีคอลัมน์/ตาราง)
do $gotrue$
declare
  v_ids uuid[] := array[${Object.values(USER_UUID).map((u) => `'${u}'`).join(", ")}]::uuid[];
  v_col text;
begin
  if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = 'aud') then
    update auth.users
      set instance_id = '00000000-0000-0000-0000-000000000000', aud = 'authenticated', role = 'authenticated',
          updated_at = coalesce(updated_at, created_at)
      where id = any(v_ids);
  end if;
  foreach v_col in array array['confirmation_token','recovery_token','email_change_token_new','email_change',
                               'email_change_token_current','phone_change','phone_change_token','reauthentication_token'] loop
    if exists (select 1 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name = v_col) then
      execute format('update auth.users set %I = coalesce(%I, %L) where id = any($1)', v_col, v_col, '') using v_ids;
    end if;
  end loop;
  if to_regclass('auth.identities') is not null then
    insert into auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
    select u.id::text, u.id,
           jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true, 'phone_verified', false),
           'email', u.created_at, u.created_at
    from auth.users u
    where u.id = any(v_ids)
    on conflict do nothing;
  end if;
end $gotrue$;`);

// บัญชีแอดมินเดโมเห็นได้ทั้งฝั่งผู้จ้างและผู้ขาย (migration 20261210002700) — สร้างผ่าน RPC จริง
emit(`-- แอดมินเดโม: งานทั้งฝั่งผู้จ้างและผู้ขาย
${AS_FUNCTION ? "perform" : "select"} public.demo_admin_both_sides();`);

emit("commit;");

if (missingUsers.size) problems.push(`user ids without uuid mapping: ${[...missingUsers].join(", ")}`);
if (problems.length) {
  console.error("seed generation problems:\n- " + problems.join("\n- "));
  process.exit(1);
}
if (!AS_FUNCTION) {
  process.stdout.write(out.join("\n") + "\n");
} else {
  // เอาเฉพาะคำสั่งระหว่าง begin; … commit; มาเป็นเนื้อฟังก์ชัน (ฟังก์ชันรันใน transaction ของผู้เรียกอยู่แล้ว)
  const sql = out.join("\n");
  const start = sql.indexOf("\nbegin;\n");
  const end = sql.lastIndexOf("\ncommit;");
  if (start < 0 || end < start) {
    console.error("seed generation problems:\n- หา begin;/commit; ไม่เจอ");
    process.exit(1);
  }
  const body = sql.slice(start + "\nbegin;\n".length, end);
  if (body.includes("$demo_reset$")) {
    console.error("seed generation problems:\n- เนื้อ seed มี $demo_reset$ ซ้ำกับ tag ของฟังก์ชัน");
    process.exit(1);
  }
  process.stdout.write(`-- Waddle · ฟังก์ชันรีเซ็ตข้อมูลเดโม (สร้างอัตโนมัติ — อย่าแก้ด้วยมือ)
-- สร้างใหม่: TZ=Asia/Bangkok npx tsx supabase/seed/generate-seed.ts --function > supabase/migrations/20261210001700_demo_reset_v4.sql
-- เนื้อเดียวกับ supabase/reset-demo.sql: ล้างข้อมูลแอปทุกตารางใน public ยกเว้น profiles/accounts/user_prefs แล้วโหลดข้อมูลตัวอย่างใหม่
-- เรียกได้เฉพาะ service role (ไม่อยู่ใน lib/server/rpc-registry.ts จึงเรียกผ่าน /api/rpc ไม่ได้)
--   ใช้: node scripts/demo-reset.mjs  (อ่าน SUPABASE_SERVICE_ROLE_KEY จาก .env.local) หรือ SQL Editor: select public.demo_reset();
create or replace function public.demo_reset()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $demo_reset$
begin
${body}
end
$demo_reset$;

revoke execute on function public.demo_reset() from public, anon, authenticated;
grant execute on function public.demo_reset() to service_role;
`);
}
