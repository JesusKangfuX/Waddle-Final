/**
 * แปลหน้าเว็บเป็นภาษาอังกฤษตอนแสดงผล (D-110)
 *
 * ทำไมแปลที่ DOM: ข้อความไทยกระจายอยู่ ~250 ไฟล์ (หน้าจอ ข้อมูลเดโม ข้อความแจ้งเตือนที่สร้างตอนใช้งาน)
 * การแปลตอนแสดงผลจึงไม่ต้องแก้คอมโพเนนต์เดิม และข้อความใหม่ที่ทีมเพิ่มภายหลังแค่เติมใน en.json
 *
 * หลักกันพัง
 * - เปลี่ยนแค่ nodeValue ของ text node / ค่า attribute (ไม่สร้างหรือย้าย node) → React ยังอัปเดต node เดิมได้ตามปกติ
 * - จำข้อความต้นฉบับของแต่ละ node ไว้ เมื่อ React เขียนข้อความใหม่ทับ ก็แปลใหม่จากต้นฉบับใหม่
 * - ข้อความที่ React แยกเป็นหลาย text node ({ตัวแปร} ใน JSX) แปลรวมทั้งประโยค แล้วใส่ไว้ node แรก
 * - ไม่แตะส่วนที่ยัง hydrate ไม่เสร็จ (ไม่มี __reactFiber) กัน hydration mismatch · ไม่แตะ textarea/input value/[translate=no]
 */
import { Translator, hasThai, type Dict } from "./translate";

const ATTRS = ["placeholder", "aria-label", "title", "alt", "aria-description", "aria-roledescription", "aria-valuetext"];
const SKIP = "script,style,noscript,textarea,code,[contenteditable=''],[contenteditable='true'],[translate='no'],.notranslate";
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE"]);

type Rec = { src: string; out: string };
const textRec = new WeakMap<Text, Rec>();
const attrRec = new WeakMap<Element, Record<string, Rec>>();

let tr: Translator | null = null;
let dict: Dict | null = null;
const readyCallbacks = new Set<() => void>();
let write = true;
let started = false;
const pending = new Set<Element>();
let pendingTimer = 0;

declare global {
  interface Window {
    /** สคริปต์ทดสอบตั้งค่าไว้ = ตรวจคำที่ยังไม่มีคำแปลโดยไม่เปลี่ยนหน้า (ภาษาไทยตามเดิม) */
    __I18N_AUDIT__?: boolean;
    __i18nMiss?: (s: string) => void;
    __waddleI18n?: { misses: Set<string>; translate: (s: string) => string | null; strictHydration: boolean };
  }
}

type FiberLike = { alternate: FiberLike | null; flags: number; return: FiberLike | null; tag: number };
const fiberOf = (el: Element): FiberLike | null => {
  const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  return key ? (el as unknown as Record<string, FiberLike>)[key] : null;
};
/**
 * hydrate เสร็จและ commit แล้วจริงไหม — เหมือน getNearestMountedFiber(fiber) === fiber ของ React
 * (4098 = Placement | Hydrating) · แค่มี __reactFiber ไม่พอ: React อาจลอง hydrate แล้วพักไว้ (Suspense) แล้วลองใหม่
 */
function committed(el: Element): boolean {
  const fiber = fiberOf(el);
  if (!fiber) return false;
  let nearest: FiberLike | null = fiber;
  let node = fiber;
  for (let next: FiberLike | null = fiber; next && !next.alternate; next = node.return) {
    node = next;
    if (node.flags & 4098) nearest = node.return;
  }
  while (node.return) node = node.return;
  return node.tag === 3 && nearest === fiber;
}
let checkFlags = true; // React เปลี่ยนโครงสร้างภายใน → ถอยไปใช้แค่ "มี fiber"
const readySet = new WeakSet<Element>();
// ห้ามแก้ข้อความก่อน React hydrate ส่วนนั้นเสร็จ (ไม่งั้น "Hydration failed") — ไม่มีการหมดเวลารอ
function ready(el: Element): boolean {
  if (readySet.has(el) || el.closest("head") !== null) return true;
  const ok = checkFlags ? committed(el) : fiberOf(el) !== null;
  if (ok) readySet.add(el);
  return ok;
}
const skipped = (el: Element) => el.closest(SKIP) !== null;
// placeholder/aria-label ของช่องพิมพ์ (textarea) แปลได้ — แค่ไม่แตะข้อความที่ผู้ใช้พิมพ์
const NO_ATTR = "[contenteditable=''],[contenteditable='true'],[translate='no'],.notranslate";
const isField = (el: Element) => el.tagName === "TEXTAREA";

function srcOf(t: Text): string {
  const r = textRec.get(t);
  const v = t.nodeValue ?? "";
  return r && v === r.out ? r.src : v;
}

function put(t: Text, src: string, out: string) {
  textRec.set(t, { src, out });
  if (write && t.nodeValue !== out) t.nodeValue = out;
}

/** element ที่มีลูกเป็นข้อความ: แปลทั้งประโยคถ้าแยกเป็นหลาย node, ไม่งั้นแปลทีละ node */
function processParent(el: Element) {
  if (!tr || SKIP_TAGS.has(el.tagName) || skipped(el)) return;
  if (!ready(el)) {
    pending.add(el);
    return;
  }
  const full = el.getAttribute("data-i18n-full");
  if (full !== null) {
    processFull(el, full, Number(el.getAttribute("data-i18n-max")) || 0);
    return;
  }
  const initialOf = el.getAttribute("data-i18n-initial");
  if (initialOf !== null) {
    processInitial(el, initialOf);
    return;
  }
  const group = el.closest("[data-i18n-group]");
  if (group && group !== el) {
    processGroup(group);
    return;
  }
  if (el.hasAttribute("data-i18n-group")) {
    processGroup(el);
    return;
  }
  const texts: Text[] = [];
  let pure = true;
  el.childNodes.forEach((n) => {
    if (n.nodeType === 3) texts.push(n as Text);
    else if (n.nodeType !== 8) pure = false;
  });
  if (!texts.length) return;
  if (pure && texts.length > 1 && joinAndPut(texts)) return;
  let left = false;
  const ctx = el.closest("[data-i18n-ctx]")?.getAttribute("data-i18n-ctx");
  for (const t of texts) {
    const s = srcOf(t);
    if (!hasThai(s)) {
      if (textRec.has(t)) put(t, s, s);
      continue;
    }
    const out = tr.translate(s, ctx);
    if (out === null) left = true;
    put(t, s, out === null ? s : spaced(t, s, startsLine(t) ? capFirst(out) : out));
  }
  // จดทั้งประโยคไว้ด้วย (ช่วยเขียน pattern ในพจนานุกรม)
  if (left && pure && texts.length > 1) tr.translate(texts.map(srcOf).join(""));
}

/**
 * ภาษาไทยไม่เว้นวรรคระหว่างคำ: "<b>ฟ้า</b>ได้รับงาน" แปลแล้วต้องเป็น "Fah got the job" ไม่ใช่ "Fahgot the job"
 * → ข้อความที่ชิดกับ element ข้าง ๆ ใส่ช่องว่างให้ (ยกเว้นขึ้นต้น/ลงท้ายด้วยเครื่องหมายที่ไม่ต้องเว้น)
 */
function spaced(t: Text, src: string, out: string): string {
  const sib = (n: ChildNode | null, dir: "prev" | "next"): ChildNode | null => {
    while (n && n.nodeType === 8) n = dir === "prev" ? n.previousSibling : n.nextSibling;
    return n;
  };
  const hasContent = (n: ChildNode | null) => !!n && (n.nodeType === 1 || ((n.nodeValue ?? "") !== "" && n.nodeType === 3));
  const prev = sib(t.previousSibling, "prev");
  const next = sib(t.nextSibling, "next");
  let res = out;
  if (!/^\s/.test(src) && hasContent(prev) && !/\s$/.test(prev?.textContent ?? "") && /^[A-Za-z0-9฿(“"'&]/.test(res)) res = ` ${res}`;
  if (!/\s$/.test(src) && hasContent(next) && !/^\s/.test(next?.textContent ?? "") && /[A-Za-z0-9.,!?:;)”"'%]$/.test(res) && !/^[.,!?:;)]/.test(next?.textContent ?? "")) res = `${res} `;
  return res;
}

/** ภาษาไทยไม่มีตัวพิมพ์ใหญ่ → ข้อความที่ขึ้นต้นบรรทัดด้วยคำ (เช่น "requester paid") ทำให้ขึ้นต้นด้วยตัวใหญ่ */
function capFirst(s: string): string {
  if (/@|:\/\/|^\s*www\./.test(s)) return s; // อีเมล/ลิงก์ คงตัวพิมพ์เดิม
  const m = /^(\s*)([a-z])([a-z]*)(?=[^A-Za-z]|$)/.exec(s);
  return m ? m[1] + m[2].toUpperCase() + s.slice(m[1].length + 1) : s;
}

const INLINE = new Set(["B", "STRONG", "SPAN", "EM", "I", "A", "MARK", "SMALL", "LABEL"]);
const hasContentBefore = (n: Node) => {
  for (let p = n.previousSibling; p; p = p.previousSibling) {
    // ไอคอน/รูป (ไม่มีตัวอักษร) ไม่นับเป็นคำนำหน้า
    if ((p.nodeType === 1 || p.nodeType === 3) && (p.textContent ?? "").trim()) return true;
  }
  return false;
};
/** ข้อความนี้อยู่ต้นบรรทัดไหม (ไม่ใช่ท่อนกลางประโยค เช่น "<b>ฟ้า</b> จ่ายแล้ว") */
function startsLine(t: Text): boolean {
  if (hasContentBefore(t)) return false;
  for (let el = t.parentElement; el && INLINE.has(el.tagName); el = el.parentElement) {
    if (hasContentBefore(el)) return false;
  }
  return true;
}

function joinAndPut(texts: Text[]): boolean {
  if (!tr) return false;
  const srcs = texts.map(srcOf);
  const joined = srcs.join("");
  if (!hasThai(joined)) return false;
  const full = tr.peek(joined);
  if (full === null || hasThai(full)) return false; // แปลไม่ครบ → แปลทีละ node แทน
  const out = tr.translate(joined);
  if (out === null) return false;
  texts.forEach((t, i) => put(t, srcs[i], i === 0 ? (startsLine(t) ? capFirst(out) : out) : ""));
  return true;
}

/** ข้อความที่ถูกตัดสั้นในโค้ด (data-i18n-full = ข้อความเต็ม) → แปลข้อความเต็ม แล้วตัดเหลือ max ตัวอักษร */
function processFull(el: Element, fullText: string, max: number) {
  const t = Array.from(el.childNodes).find((n): n is Text => n.nodeType === 3);
  if (!t || !tr) return;
  const src = srcOf(t);
  if (!hasThai(fullText)) return;
  const en = tr.translate(fullText);
  if (en === null) {
    put(t, src, tr.translate(src) ?? src);
    return;
  }
  const chars = Array.from(en.trim());
  put(
    t,
    src,
    max && chars.length > max
      ? `${chars
          .slice(0, max - 1)
          .join("")
          .trimEnd()}…`
      : en.trim(),
  );
}

/** อักษรย่อในรูปโปรไฟล์ (data-i18n-initial="ชื่อเต็ม") → อักษรแรกของชื่อภาษาอังกฤษ */
function processInitial(el: Element, name: string) {
  const t = Array.from(el.childNodes).find((n): n is Text => n.nodeType === 3);
  if (!t || !tr || !hasThai(name)) return;
  const src = srcOf(t);
  const en = tr.peek(name);
  const letter = en ? Array.from(en.trim())[0]?.toUpperCase() : undefined;
  put(t, src, letter && /[A-Za-z0-9]/.test(letter) ? letter : src);
}

/** [data-i18n-group] = ข้อความเดียวที่ถูกหั่นเป็นหลาย span (เช่น KeepWords) */
function processGroup(group: Element) {
  const texts: Text[] = [];
  const walker = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  if (!joinAndPut(texts))
    texts.forEach((t) => {
      const s = srcOf(t);
      if (hasThai(s) && tr) put(t, s, tr.translate(s) ?? s);
    });
}

function processAttrs(el: Element) {
  if (!tr || el.closest(NO_ATTR) || (!isField(el) && skipped(el))) return;
  if (!ready(el)) {
    pending.add(el);
    return;
  }
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v === null) continue;
    const recs = attrRec.get(el) ?? {};
    const r = recs[a];
    const src = r && v === r.out ? r.src : v;
    if (!hasThai(src)) continue;
    const out = capFirst(tr.translate(src) ?? src);
    recs[a] = { src, out };
    attrRec.set(el, recs);
    if (write && v !== out) el.setAttribute(a, out);
  }
}

/** เดินทั้ง subtree: เก็บ element ที่มีข้อความ/attribute ไทย */
function collect(root: Node, parents: Set<Element>, attrEls: Set<Element>) {
  if (root.nodeType === 3) {
    if (root.parentElement) parents.add(root.parentElement);
    return;
  }
  if (root.nodeType !== 1) return;
  const el = root as Element;
  if (isField(el) && !el.closest(NO_ATTR)) attrEls.add(el);
  if (SKIP_TAGS.has(el.tagName) || skipped(el)) return;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      if (n.nodeType === 1) {
        const e = n as Element;
        if (e.getAttribute("translate") === "no" || e.classList.contains("notranslate")) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS.has(e.tagName)) {
          if (isField(e)) attrEls.add(e);
          return NodeFilter.FILTER_REJECT;
        }
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const visit = (n: Node) => {
    if (n.nodeType === 3) {
      const t = n as Text;
      if (t.parentElement && (hasThai(t.nodeValue ?? "") || textRec.has(t))) parents.add(t.parentElement);
    } else if (ATTRS.some((a) => (n as Element).hasAttribute(a))) attrEls.add(n as Element);
  };
  visit(el);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) visit(n);
}

function run(parents: Set<Element>, attrEls: Set<Element>) {
  parents.forEach(processParent);
  attrEls.forEach(processAttrs);
  schedulePending();
}

/** ส่วนที่ hydrate ทีหลัง (Suspense / โหลดช้า) → ลองใหม่ทุก 200 ms จนกว่าจะพร้อมครบ */
function schedulePending() {
  if (pendingTimer || !pending.size) return;
  pendingTimer = window.setTimeout(() => {
    pendingTimer = 0;
    retryPending();
    schedulePending();
  }, 200);
}

function retryPending() {
  if (!pending.size) return;
  const els = [...pending];
  pending.clear();
  const parents = new Set<Element>();
  const attrEls = new Set<Element>();
  els.forEach((e) => collect(e, parents, attrEls));
  run(parents, attrEls);
}

let observer: MutationObserver | null = null;

/** โหลดพจนานุกรมล่วงหน้า (เริ่มตั้งแต่สคริปต์โหลด ไม่ต้องรอ hydrate) — ลดช่วงที่เห็นภาษาไทยแวบตอนเปิดหน้า */
let dictPromise: Promise<{ default: Dict }> | null = null;
export function preloadDict(): Promise<{ default: Dict }> {
  dictPromise ??= import("./en.json") as unknown as Promise<{ default: Dict }>;
  return dictPromise;
}

/** เริ่มแปลทั้งหน้า (เรียกหลัง hydrate) · write=false = โหมดตรวจ (จดคำที่ขาด ไม่เปลี่ยนหน้า) */
export async function startTranslator(opts: { write: boolean }) {
  if (started) return;
  started = true;
  write = opts.write;
  const mod = await preloadDict();
  dict = mod.default;
  tr = new Translator(dict);
  tr.onMiss = (s) => window.__i18nMiss?.(s);
  // <body> hydrate ไปแล้วแน่ ๆ ตอนนี้ — ถ้าเช็กไม่ผ่านแปลว่าโครงสร้างภายในของ React เปลี่ยน
  if (fiberOf(document.body) && !committed(document.body)) checkFlags = false;
  window.__waddleI18n = { misses: tr.misses, translate: (s) => tr?.translate(s) ?? null, strictHydration: checkFlags };

  const parents = new Set<Element>();
  const attrEls = new Set<Element>();
  collect(document.documentElement, parents, attrEls);
  run(parents, attrEls);

  observer = new MutationObserver((records) => {
    const ps = new Set<Element>();
    const as = new Set<Element>();
    for (const r of records) {
      if (r.type === "characterData") {
        if (r.target.parentElement) ps.add(r.target.parentElement);
      } else if (r.type === "attributes") {
        as.add(r.target as Element);
      } else {
        if (r.target.nodeType === 1) ps.add(r.target as Element);
        r.addedNodes.forEach((n) => collect(n, ps, as));
      }
    }
    run(ps, as);
    observer?.takeRecords(); // ทิ้งรายการที่เกิดจากการแปลของเราเอง
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });

  // ข้อมูลที่คำนวณไปก่อนพจนานุกรมโหลดเสร็จ (เช่น ผลค้นหาด้วยคำอังกฤษ) → ให้ดึงใหม่หนึ่งครั้ง
  readyCallbacks.forEach((cb) => cb());
}

/** เรียก cb เมื่อพจนานุกรมอังกฤษโหลดเสร็จ (เฉพาะโหมดภาษาอังกฤษ) · คืนฟังก์ชันยกเลิก */
export function onI18nReady(cb: () => void): () => void {
  readyCallbacks.add(cb);
  return () => readyCallbacks.delete(cb);
}

/* ---------- ค้นหาด้วยคำอังกฤษ: คำอังกฤษ → คำไทยที่มีความหมายนั้น (จากพจนานุกรม) ---------- */
const STOP = new Set(["the", "and", "for", "with", "you", "your", "are", "this", "that", "from", "not", "all", "can", "has", "have", "will", "our", "out", "get", "new", "now", "per", "any"]);
const stem = (w: string) => (w.length > 4 && w.endsWith("es") ? w.slice(0, -2) : w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w);
let termIndex: Map<string, string[]> | null = null;

function buildTermIndex(d: Dict) {
  const idx = new Map<string, string[]>();
  for (const [th, en] of Object.entries(d.exact)) {
    const key = th.trim();
    if (!en || key.length > 16 || /[{}]/.test(key)) continue;
    const words = en.toLowerCase().match(/[a-z]+/g) ?? [];
    if (!words.length || words.length > 3) continue;
    for (const w of words) {
      if (w.length < 3 || STOP.has(w)) continue;
      const s = stem(w);
      const list = idx.get(s) ?? [];
      if (!list.includes(key)) list.push(key);
      idx.set(s, list);
    }
  }
  return idx;
}

/** คำไทยที่แปลว่าคำนี้ (เช่น "noodle" → ก๋วยเตี๋ยว …) · ภาษาไทย/ยังไม่โหลด = [] */
export function englishAlternatives(word: string): string[] {
  if (!dict || !/^[a-z]{3,}$/.test(word) || STOP.has(word)) return [];
  termIndex ??= buildTermIndex(dict);
  const w = stem(word);
  const out: string[] = [];
  for (const [k, list] of termIndex) {
    if (k === w || (w.length >= 3 && k.startsWith(w))) out.push(...list);
  }
  // คำสั้นก่อน (กว้างกว่า) · จำกัดจำนวนกันผลค้นหาบวม
  return [...new Set(out)].sort((a, b) => a.length - b.length).slice(0, 40);
}

/** ข้อความแปลแล้ว (ใช้กับการค้นหา) — ยังไม่โหลดพจนานุกรม = null */
export function peekEnglish(s: string): string | null {
  return tr ? tr.peek(s) : null;
}
