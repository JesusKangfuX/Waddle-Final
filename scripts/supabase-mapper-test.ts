/**
 * ทดสอบตัวแปลงข้อมูล (lib/data/supabase/mappers.ts) กับฐานข้อมูลจริงที่โหลด seed แล้ว
 * แถวจาก task_view / service_requests / offers / user_summary_view ต้องแปลงกลับมาได้เหมือนข้อมูล mock (createSeed)
 *
 *   PGHOST=/tmp PGPORT=54329 PGUSER=postgres PATH=/usr/lib/postgresql/16/bin:$PATH \
 *   npx tsx --tsconfig tsconfig.json scripts/supabase-mapper-test.ts
 *
 * สร้างฐานข้อมูล waddle_mapper ใหม่ทุกครั้ง (stub + migrations ที่อยู่ใน git + seed)
 * เวลาเทียบแบบยอมคลาดเคลื่อน ±120 วินาที · ช่อง phone ของ UserSummary ไม่เทียบ (วิวไม่เปิดเผยเบอร์)
 */
// seed สร้างเวลาแบบเวลาไทย (day()) — บังคับ TZ ก่อนใช้ Date ครั้งแรก ไม่งั้นเวลาเลื่อนตามเครื่อง
process.env.TZ = "Asia/Bangkok";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createSeed } from "../lib/data/mock/seed";
import { mapAccount, mapOffer, mapRequest, mapTask, mapUser, type Row } from "../lib/data/supabase/mappers";

const ROOT = resolve(__dirname, "..");
const DB = process.env.MAPPER_TEST_DB ?? "waddle_mapper";

function sh(cmd: string, args: string[], input?: string) {
  return execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", input, stdio: ["pipe", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 });
}

function buildDb() {
  try {
    sh("dropdb", ["--if-exists", DB]);
  } catch {
    /* ไม่มีอยู่แล้ว */
  }
  sh("createdb", [DB]);
  const psql = (file: string) => sh("psql", ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-d", DB, "-f", file]);
  psql("supabase/tests/_supabase_stub.sql");
  const migrations = sh("git", ["ls-files", "supabase/migrations"]).trim().split("\n").filter((f) => f.endsWith(".sql")).sort();
  for (const m of migrations) psql(m);
  psql("supabase/seed.sql");
}

function query(sql: string): Row[] {
  const out = sh("psql", ["-X", "-At", "-d", DB, "-c", `select coalesce(json_agg(x), '[]'::json) from (${sql}) x`]);
  return JSON.parse(out.trim()) as Row[];
}

/* ---------- uuid ↔ id ของ mock (จากหัวไฟล์ seed.sql) ---------- */
const uuidToMock = new Map<string, string>();
for (const line of readFileSync(resolve(ROOT, "supabase/seed.sql"), "utf8").split("\n")) {
  const m = /^--\s+(u-[a-z0-9]+)\s+([0-9a-f-]{36})/.exec(line);
  if (m) uuidToMock.set(m[2], m[1]);
}

/** แทน uuid ทุกจุดด้วย id ของ mock */
function demap<T>(v: T): T {
  if (typeof v === "string") return (uuidToMock.get(v) ?? v) as T;
  if (Array.isArray(v)) return v.map(demap) as T;
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = demap(x);
    return out as T;
  }
  return v;
}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const TOLERANCE_MS = 120_000;

/** เทียบลึก: เวลา ISO ยอม ±120 วิ · คืนรายการจุดที่ต่าง */
function diff(a: unknown, b: unknown, path: string, out: string[], ignore: Set<string>) {
  if (typeof a === "string" && typeof b === "string" && ISO.test(a) && ISO.test(b)) {
    if (Math.abs(Date.parse(a) - Date.parse(b)) > TOLERANCE_MS) out.push(`${path}: ${a} ≠ ${b}`);
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) out.push(`${path}: length ${a.length} ≠ ${b.length}`);
    a.forEach((x, i) => diff(x, b[i], `${path}[${i}]`, out, ignore));
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) {
      if (ignore.has(k)) continue;
      diff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`, out, ignore);
    }
    return;
  }
  if (a !== b) out.push(`${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
}

/** ทำให้เหมือน JSON (ตัด undefined) */
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

let pass = 0;
let fail = 0;
function check(name: string, got: unknown, want: unknown, ignore: string[] = []) {
  const out: string[] = [];
  diff(plain(got), plain(want), name, out, new Set(ignore));
  if (out.length) {
    fail++;
    console.log(`FAIL ${name}\n  ${out.slice(0, 8).join("\n  ")}`);
  } else pass++;
}

buildDb();
const seed = createSeed();

// งาน
const taskRows = query("select * from task_view");
const tasks = new Map(taskRows.map((r) => { const t = demap(mapTask(r)); return [t.id, t] as const; }));
for (const want of seed.tasks) {
  const got = tasks.get(want.id);
  if (!got) {
    fail++;
    console.log(`FAIL task ${want.id}: not in task_view`);
    continue;
  }
  check(`task ${want.id}`, got, want);
}

// ผู้ใช้ (วิวไม่มีเบอร์)
const users = new Map(query("select * from user_summary_view").map((r) => { const u = demap(mapUser(r)); return [u.id, u] as const; }));
for (const want of seed.users) {
  const got = users.get(want.id);
  if (!got) {
    fail++;
    console.log(`FAIL user ${want.id}: not in user_summary_view`);
    continue;
  }
  // seed.users มีวัตถุ Me ของ "ฉัน" ปนอยู่ — ช่องเฉพาะของ Me เทียบแยกด้านล่าง
  check(`user ${want.id}`, got, want, ["phone", "email", "account", "requestsDone"]);
}

// Me (= getMe): profile + accounts
{
  const meUuid = [...uuidToMock].find(([, id]) => id === "u-me")?.[0] ?? "";
  const p = query(`select * from profiles where id = '${meUuid}'`)[0];
  const a = query(`select * from accounts where user_id = '${meUuid}'`)[0];
  const me = demap({
    ...mapUser(p),
    email: String(a?.email ?? ""),
    phone: String(a?.phone ?? ""),
    account: mapAccount(a),
    requestsDone: Number(p.requests_done ?? 0),
  });
  check("me", me, seed.me);
}

// ประกาศขอยืม + ข้อเสนอ
const requests = new Map(query("select * from service_requests").map((r) => { const q = demap(mapRequest(r)); return [q.id, q] as const; }));
for (const want of seed.requests) check(`request ${want.id}`, requests.get(want.id) ?? null, want);
const offers = new Map(query("select * from offers").map((r) => { const o = demap(mapOffer(r)); return [o.id, o] as const; }));
for (const want of seed.offers) check(`offer ${want.id}`, offers.get(want.id) ?? null, want);

console.log(`\nmapper test: ${pass} passed, ${fail} failed (tasks ${seed.tasks.length}, users ${seed.users.length}, requests ${seed.requests.length}, offers ${seed.offers.length})`);
try {
  sh("dropdb", ["--if-exists", DB]);
} catch {
  /* ไม่เป็นไร */
}
process.exit(fail ? 1 : 0);
