/**
 * ตัวแปลข้อความไทย → อังกฤษ จากพจนานุกรม (lib/i18n/en.json) — D-110
 *
 * พจนานุกรมมี 2 ส่วน
 * - exact:    ข้อความเต็ม → คำแปล
 * - patterns: ข้อความที่มีช่องแทรก {0} {1} (มาจาก template literal / JSX ที่มี {ตัวแปร}) → คำแปลที่มี {0} {1}
 *             ในคำแปลใช้ [[0|job|jobs]] = เลือกรูปเอกพจน์เมื่อค่า {0} เป็น 1
 * ค่าในช่องแทรกจะถูกแปลซ้ำ (เช่น ชื่อหมวด) · หาไม่เจอ = คืน null (คงภาษาไทยไว้) และจดไว้ใน misses
 * คำเดียวกันที่ความหมายต่างตามที่อยู่ ใส่คีย์ "บริบท::ข้อความ" (เช่น "mode::รับงาน" = Work) แล้วครอบ element ด้วย data-i18n-ctx="mode"
 */

export type Dict = { exact: Record<string, string>; patterns: Record<string, string> };

const THAI = /[฀-฾เ-๿]/;
export const hasThai = (s: string) => THAI.test(s);

/** รูปมาตรฐานของคีย์: ตัด word joiner/อักขระล่องหน, nbsp → ช่องว่าง, ยุบช่องว่าง (ต้องตรงกับสคริปต์ดึงข้อความ) */
export const normKey = (s: string) =>
  s
    .replace(/[⁠​‌‍﻿]/g, "")
    .replace(/ /g, " ")
    .replace(/\s+/g, " ")
    .trim();

type Pattern = { re: RegExp; anchor: string; out: string; score: number; glue: [boolean, boolean][]; unitOnly: boolean };

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- วันที่/เวลาแบบไทย (lib/format.ts, toLocaleString("th-TH")) ---------- */
const MONTHS: Record<string, string> = {
  "ม.ค.": "Jan",
  "ก.พ.": "Feb",
  "มี.ค.": "Mar",
  "เม.ย.": "Apr",
  "พ.ค.": "May",
  "มิ.ย.": "Jun",
  "ก.ค.": "Jul",
  "ส.ค.": "Aug",
  "ก.ย.": "Sep",
  "ต.ค.": "Oct",
  "พ.ย.": "Nov",
  "ธ.ค.": "Dec",
  มกราคม: "January",
  กุมภาพันธ์: "February",
  มีนาคม: "March",
  เมษายน: "April",
  พฤษภาคม: "May",
  มิถุนายน: "June",
  กรกฎาคม: "July",
  สิงหาคม: "August",
  กันยายน: "September",
  ตุลาคม: "October",
  พฤศจิกายน: "November",
  ธันวาคม: "December",
};
const DAYS: Record<string, string> = {
  "อา.": "Sun",
  "จ.": "Mon",
  "อ.": "Tue",
  "พ.": "Wed",
  "พฤ.": "Thu",
  "ศ.": "Fri",
  "ส.": "Sat",
  อาทิตย์: "Sunday",
  จันทร์: "Monday",
  อังคาร: "Tuesday",
  พุธ: "Wednesday",
  พฤหัสบดี: "Thursday",
  ศุกร์: "Friday",
  เสาร์: "Saturday",
};
const MONTH_RE = Object.keys(MONTHS)
  .sort((a, b) => b.length - a.length)
  .map(escapeRe)
  .join("|");
const DAY_RE = Object.keys(DAYS)
  .sort((a, b) => b.length - a.length)
  .map(escapeRe)
  .join("|");
// (วัน)? (ที่) เลขวัน เดือน (ปี)?
const DATE_RE = new RegExp(`(?:(?:วัน)?(${DAY_RE})(?:ที่)?\\s*)?(\\d{1,2})\\s*(${MONTH_RE})(?:\\s*(\\d{4}))?`, "g");
const TIME_RE = /(\d{1,2}[:.]\d{2})\s*น\./g;

function englishDates(s: string): string {
  return s
    .replace(DATE_RE, (_m, day: string | undefined, d: string, mon: string, y: string | undefined) => {
      let year = y ? Number(y) : 0;
      if (year > 2400) year -= 543; // พ.ศ. → ค.ศ.
      return [day ? DAYS[day] : "", d, MONTHS[mon], year ? String(year) : ""].filter(Boolean).join(" ");
    })
    .replace(TIME_RE, "$1");
}

const SEP_HEAD = /^[·•+—–|,/]\s+/;
/** "· ข้อความ" → ["ข้อความ", คำแปลที่ตัดตัวคั่นหน้าออก] · ไม่มีตัวคั่น = null */
function stripSep(key: string, v: string): [string, string] | null {
  if (!SEP_HEAD.test(key)) return null;
  const k2 = key.replace(SEP_HEAD, "");
  if (!hasThai(k2)) return null;
  return [k2, v.replace(/^\s*[·•+—–|,/]\s*/, "")];
}

type Found = { complete?: string; partial?: string };
const COUNT_TAIL = /^([\s\S]*?\S)\s*(\(\s*\d[\d,]*\s*\))$/;
// ส่วนหัว/ท้ายที่ไม่มีภาษาไทย (เช่น "S · " หรือ " ฿450") แยกออกแล้วแปลเฉพาะตรงกลาง
const EDGE = /^([^฀-฾เ-๿]*\s)?([\s\S]*?[฀-฾เ-๿][\s\S]*?[^\s]?)(\s[^฀-฾เ-๿]*)?$/;

const SEPARATORS = [" · ", " • ", " | ", " — ", " – ", " / ", " + ", ", ", " "];
// ขอบข้อความที่ไม่ใช่ตัวอักษร (อีโมจิ วงเล็บ เครื่องหมาย) แยกออกก่อนแปลแกนกลาง
const WRAP = /^([^฀-๿A-Za-z0-9฿]*)([\s\S]*?)([^฀-๿A-Za-z0-9฿]*)$/;

export class Translator {
  private exact = new Map<string, string>();
  private patterns: Pattern[] = [];
  private cache = new Map<string, string | null>();
  /** ข้อความไทยที่ยังไม่มีคำแปล (ใช้ตรวจ/เติมพจนานุกรม) */
  readonly misses = new Set<string>();
  onMiss?: (s: string) => void;

  constructor(dict: Dict) {
    for (const [k, v] of Object.entries(dict.exact)) {
      if (!v) continue;
      const key = normKey(k);
      this.exact.set(key, v);
      // ส่วนเสริมที่ขึ้นต้นด้วยตัวคั่น (" · ทำทีหลังได้") มักถูกต่อท้ายประโยคอื่น → จำแบบไม่มีตัวคั่นด้วย
      const bare = stripSep(key, v);
      if (bare && !this.exact.has(bare[0])) this.exact.set(bare[0], bare[1]);
    }
    for (const [k, v] of Object.entries(dict.patterns)) {
      if (!v) continue;
      this.addPattern(normKey(k), v);
      const bare = stripSep(normKey(k), v);
      if (bare) this.addPattern(bare[0], bare[1]);
    }
    this.patterns.sort((a, b) => b.score - a.score);
  }

  private addPattern(key: string, v: string) {
    {
      const parts = key.split(/\{\d+\}/);
      const order = Array.from(key.matchAll(/\{(\d+)\}/g), (m) => Number(m[1]));
      const literal = parts.join("");
      if (!hasThai(literal)) return;
      // ช่องแทรกว่างได้ (ส่วนเสริมที่บางครั้งไม่มี เช่น cond ? "…" : "")
      // " {n} " ที่ค่าว่างแล้วช่องว่างสองช่องถูกยุบเหลือช่องเดียว → ให้ "ค่า + ช่องว่าง" เป็นส่วนที่ไม่มีก็ได้
      let src = escapeRe(parts[0]);
      const glue: [boolean, boolean][] = [];
      for (let i = 1; i < parts.length; i++) {
        const before = parts[i - 1];
        let after = parts[i];
        if (before.endsWith(" ") && after.startsWith(" ")) {
          src += "(?:([\\s\\S]+?) )?";
          after = after.slice(1);
        } else {
          // ช่องแทรกที่ติดกับคำไทย (ไม่มีช่องว่างคั่น) → ค่าที่จับได้ต้องไม่ขึ้นต้น/ลงท้ายด้วยช่องว่าง
          // กัน "รีวิว{0}" ไปจับ "รีวิว (3)"
          // (ตรวจหลังจับได้ใน byPattern — ไม่ใช้ lookbehind เพราะ Safari iOS < 16.4 ไม่รองรับ)
          glue.push([before !== "" && !/\s$/.test(before), after !== "" && !/^\s/.test(after)]);
          src += "([\\s\\S]*?)";
          src += escapeRe(after);
          continue;
        }
        glue.push([false, false]);
        src += escapeRe(after);
      }
      // ลำดับช่องแทรกในคำแปลอ้างเลขเดิมของต้นฉบับ → เก็บแผนที่ group → เลข
      const out = v.replace(/\{(\d+)\}/g, (_m, n: string) => `{#${order.indexOf(Number(n))}}`).replace(/\[\[(\d+)\|/g, (_m, n: string) => `[[#${order.indexOf(Number(n))}|`);
      // anchor = ส่วนตายตัวที่ยาวที่สุด (ไม่นับช่องว่าง) ใช้คัดกรองก่อนลอง regex
      const anchor = parts.reduce((a, b) => (b.length > a.length ? b : a), "").replace(/\s/g, "");
      // pattern สั้น ๆ ที่ช่องอยู่หน้าสุด แบบ "{0} ชิ้น" / "{0} ครั้ง" = หน่วยนับ ค่าในช่องต้องเป็นตัวเลข (B-14/B-50: "ขายโดย {0}" / "โทรหา {0}" ช่องอยู่ท้าย = ชื่อคน → แปลได้) — ถ้าเป็นข้อความไทย (ชื่อสินค้า/ชื่องานที่ผู้ใช้พิมพ์) ห้ามจับ · ช่องแทรกหลายช่อง ("{0} จาก {1}: {2}") ไม่ใช่หน่วยนับ
      this.patterns.push({ re: new RegExp(`^${src}$`), anchor, out, score: literal.length, glue, unitOnly: parts[0] === "" && parts.length === 2 && literal.replace(/\s/g, "").length <= 6 });
    }
  }

  /** แปลข้อความ (คงช่องว่างหัว/ท้ายเดิม) · ไม่มีไทย = คืนตามเดิม · หาไม่เจอ = null · ctx = บริบทจาก data-i18n-ctx */
  translate(raw: string, ctx?: string | null): string | null {
    if (!hasThai(raw)) return raw;
    const lead = raw.match(/^\s*/)?.[0] ?? "";
    const trail = raw.match(/\s*$/)?.[0] ?? "";
    const k = normKey(raw);
    const inCtx = ctx ? this.exact.get(`${ctx}::${k}`) : undefined;
    const out = inCtx ?? this.key(k, 0, true);
    if (out === null) return null;
    return lead + out + (trail && raw.trim() ? trail : "");
  }

  /** แปลแบบไม่จดคำที่ขาด (ใช้กับการค้นหา) */
  peek(raw: string): string | null {
    if (!hasThai(raw)) return raw;
    return this.key(normKey(raw), 0, false);
  }

  private key(k: string, depth: number, record: boolean): string | null {
    if (!hasThai(k)) return k;
    if (this.cache.has(k)) {
      const hit = this.cache.get(k) ?? null;
      if (hit === null && record) this.miss(k);
      return hit;
    }
    const res = depth > 6 ? null : this.resolve(k, depth);
    this.cache.set(k, res);
    if (res === null && record) this.miss(k);
    return res;
  }

  private miss(k: string) {
    if (this.misses.has(k)) return;
    this.misses.add(k);
    this.onMiss?.(k);
  }

  /** ลอง pattern (คะแนนในช่วงที่กำหนด) → คำแปลครบ (ไม่เหลือไทย) ตัวแรก + คำแปลบางส่วนตัวแรก */
  private byPattern(s: string, depth: number, minScore: number, maxScore = Infinity): Found {
    const flat = s.replace(/\s/g, "");
    let partial: string | undefined;
    for (const p of this.patterns) {
      if (p.score < minScore || p.score >= maxScore) continue;
      if (p.anchor && !flat.includes(p.anchor)) continue;
      const m = p.re.exec(s);
      if (!m) continue;
      const raw = m.slice(1).map((g) => g ?? "");
      // ค่าที่ติดกับคำไทยแต่ขึ้นต้น/ลงท้ายด้วยช่องว่าง = จับผิดที่ (ยกเว้นส่วนเสริมที่มีตัวคั่นของตัวเอง เช่น " · …")
      const badEdge = (g: string, i: number) => g !== "" && ((p.glue[i]?.[0] && /^\s/.test(g) && !/^\s*[·•—–|/+,]/.test(g)) || (p.glue[i]?.[1] && /\s$/.test(g) && !/[·•—–|/+,]\s*$/.test(g)));
      if (raw.some(badEdge)) continue;
      if (p.unitOnly && raw.some((g) => hasThai(g))) continue;
      const groups = raw.map((g) => {
        const t = g.trim();
        if (!hasThai(t)) return g;
        const en = this.key(t, depth + 1, false) ?? t;
        return (g.match(/^\s*/)?.[0] ?? "") + en + (g.match(/\s*$/)?.[0] ?? "");
      });
      const out = p.out
        .replace(/\[\[#(\d+)\|([^|\]]*)\|([^\]]*)\]\]/g, (_x, i: string, one: string, many: string) => (Number((raw[Number(i)] ?? "").replace(/[^\d.-]/g, "")) === 1 ? one : many))
        .replace(/\{#(-?\d+)\}/g, (_x, i: string) => groups[Number(i)] ?? "")
        .replace(/ {2,}/g, " ");
      if (!hasThai(out)) return { complete: out };
      partial ??= out;
    }
    return { partial };
  }

  /** "ก · ข · ค" → แปลทีละช่วง โดยลองรวมหลายช่วงที่ติดกันก่อน (มีคำแปลของ "ก · ข" ทั้งก้อน) */
  private bySeparator(s: string, sep: string, depth: number): Found {
    const parts = s.split(sep);
    const n = parts.length;
    if (n < 2 || n > 8) return {};
    const out: string[] = [];
    let changed = false;
    let complete = true;
    for (let i = 0; i < n;) {
      let taken = false;
      for (let j = n; j > i; j--) {
        if (j - i === n) continue;
        const cand = parts.slice(i, j).join(sep);
        if (!hasThai(cand)) {
          if (j === i + 1) {
            out.push(cand);
            i = j;
            taken = true;
            break;
          }
          continue;
        }
        const t = this.key(cand, depth + 1, false);
        if (t !== null && !hasThai(t)) {
          out.push(t);
          changed = true;
          i = j;
          taken = true;
          break;
        }
      }
      if (taken) continue;
      const t = this.key(parts[i], depth + 1, false);
      if (t !== null && t !== parts[i]) changed = true;
      if (t === null || hasThai(t)) complete = false;
      out.push(t ?? parts[i]);
      i += 1;
    }
    if (!changed) return {};
    const joined = out.join(sep);
    return complete ? { complete: joined } : { partial: joined };
  }

  private resolve(k: string, depth: number): string | null {
    const hit = this.exact.get(k);
    if (hit !== undefined) return hit;

    const dated = englishDates(k);
    if (dated !== k) {
      if (!hasThai(dated)) return dated;
      const h2 = this.exact.get(dated);
      if (h2 !== undefined) return h2;
    }
    const s = dated;
    // "บริการ (3)" = ป้าย + จำนวนในวงเล็บ → แปลป้ายแล้วต่อจำนวน (ก่อน pattern ที่อาจจับผิด เช่น "รีวิว {0}")
    const count = COUNT_TAIL.exec(s);
    if (count) {
      const head = this.key(count[1], depth + 1, false);
      if (head !== null && !hasThai(head)) return `${head} ${count[2]}`;
    }
    const partials: (string | undefined)[] = [];
    const tryFound = (f: Found) => {
      if (f.partial !== undefined) partials.push(f.partial);
      return f.complete;
    };
    // pattern ที่ใช้กับข้อความเดิมก่อน (มี "น." อยู่ในต้นฉบับ) แล้วค่อยแบบแปลงวันที่
    const patterns = (min: number, max?: number) => tryFound(this.byPattern(k, depth, min, max)) ?? (dated !== k ? tryFound(this.byPattern(dated, depth, min, max)) : undefined);

    // 1) pattern ที่มีส่วนตายตัวยาวพอ (เจาะจง) 2) แยกตามตัวคั่น 3) pattern สั้น ๆ ("{0} กก.") 4) ขอบอีโมจิ/วงเล็บ 5) แยกตามช่องว่าง 6) ตัดท้ายที่ไม่ใช่ภาษาไทย
    let r = patterns(4);
    if (r !== undefined) return r;
    for (const sep of SEPARATORS) {
      if (sep === " " || !s.includes(sep)) continue;
      r = tryFound(this.bySeparator(s, sep, depth));
      if (r !== undefined) return r;
    }
    r = patterns(0, 4);
    if (r !== undefined) return r;
    const w = WRAP.exec(s);
    if (w && (w[1] || w[3]) && w[2]) {
      const core = this.key(w[2], depth + 1, false);
      if (core !== null) {
        if (!hasThai(core)) return w[1] + core + w[3];
        partials.push(w[1] + core + w[3]);
      }
    }
    if (s.includes(" ")) {
      r = this.bySeparator(s, " ", depth).complete;
      if (r !== undefined) return r;
    }
    const edge = EDGE.exec(s);
    if (edge && (edge[1] || edge[3])) {
      const core = this.key(edge[2], depth + 1, false);
      if (core !== null && !hasThai(core)) return (edge[1] ?? "") + core + (edge[3] ?? "");
    }
    return partials.find((x) => x !== undefined) ?? null;
  }
}
