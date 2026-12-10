// หาข้อความไทยในโค้ดที่ยังไม่มีคำแปลอังกฤษใน lib/i18n/en.json (D-110)
// ใช้: npm run i18n:missing            → แสดงรายการที่ขาด (exit 1 ถ้ามี)
//      node scripts/i18n-missing.mjs --json out.json  → เขียนรายการที่ขาดพร้อมไฟล์/บรรทัดเป็น JSON (ไว้ส่งแปล)
// วิธีเติม: เพิ่มคู่ "ข้อความไทย": "English" ใน en.json ส่วน exact (ข้อความเต็ม) หรือ patterns (มี {0} {1} แทนค่าที่เปลี่ยนตอนใช้งาน)
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const projectDir = process.cwd();
const jsonOut = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;
const require = createRequire(join(projectDir, "package.json"));
const ts = require("typescript");

const THAI = /[฀-฾เ-๿]/;
const norm = (s) => s.replace(/[⁠​‌‍﻿]/g, "").replace(/ /g, " ").replace(/\s+/g, " ").trim();

const ROOTS = ["app", "features", "components", "lib"];
const SKIP_DIRS = new Set(["node_modules", ".next"]);
const SKIP_FILES = [/^app[\\/]dev[\\/]/];
// arrays that are word lists for matching, never rendered
const SKIP_ARRAY_PROPS = { "lib/moderation.ts": ["thai", "latin", "except"], };
const SKIP_DECLS = { "lib/search.ts": ["SYNONYMS", "DICTIONARY", "SPELLING"], "lib/thai.ts": ["WORDS"], "lib/moderation.ts": ["BANK", "LINE_ID"] };

function walk(dir, acc) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, acc);
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) acc.push(p);
  }
  return acc;
}

const entries = new Map(); // src -> {src, kind, refs:[{file,line,ctx}]}
function add(src, kind, file, sf, node) {
  const s = norm(src);
  if (!THAI.test(s)) return;
  if (kind === "pattern") {
    const literal = s.replace(/\{\d+\}/g, "");
    if (!THAI.test(literal)) return;
    // a bare placeholder pattern like "{0}" is useless
    if (/^\{\d+\}$/.test(s)) return;
  }
  const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
  const lines = sf.text.split(/\r?\n/);
  const ctx = (lines[line] ?? "").trim().slice(0, 220);
  let e = entries.get(s);
  if (!e) {
    e = { src: s, kind, refs: [] };
    entries.set(s, e);
  }
  if (e.refs.length < 3) e.refs.push({ file, line: line + 1, ctx });
}

// JSX whitespace rule (same as TS/Babel): trim lines, drop blank lines, join with a single space
const ENTITIES = { "&ldquo;": "“", "&rdquo;": "”", "&lsquo;": "‘", "&rsquo;": "’", "&quot;": '"', "&apos;": "'", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&hellip;": "…", "&middot;": "·", "&mdash;": "—", "&ndash;": "–", "&times;": "×" };
function jsxTextValue(raw) {
  raw = raw.replace(/&[a-z]+;/g, (m) => ENTITIES[m] ?? m);
  const lines = raw.split(/\r\n|\n|\r/);
  let out = "";
  lines.forEach((ln, i) => {
    let t = ln.replace(/\t/g, " ");
    if (i !== 0) t = t.replace(/^[ ]+/, "");
    if (i !== lines.length - 1) t = t.replace(/[ ]+$/, "");
    if (t) out += (out ? " " : "") + t;
  });
  return out;
}

function isSkipped(node, file) {
  const props = SKIP_ARRAY_PROPS[file] ?? [];
  const decls = SKIP_DECLS[file] ?? [];
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isPropertyAssignment(p) && props.includes(p.name.getText())) return true;
    if (ts.isVariableDeclaration(p) && decls.includes(p.name.getText())) return true;
    if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p)) return true;
  }
  return false;
}

// flatten a + b + c string concatenation into literal / placeholder parts
function concatParts(node, parts) {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    concatParts(node.left, parts);
    concatParts(node.right, parts);
  } else if (ts.isParenthesizedExpression(node)) concatParts(node.expression, parts);
  else if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) parts.push({ lit: node.text });
  else if (ts.isTemplateExpression(node)) parts.push({ lit: templatePattern(node) , templ: true});
  else parts.push({ ph: true });
}
function templatePattern(node, start = 0) {
  let i = start;
  let s = node.head.text;
  for (const span of node.templateSpans) {
    s += `{${i++}}` + span.literal.text;
  }
  return s;
}
function renumber(s) {
  let i = 0;
  return s.replace(/\{\d+\}/g, () => `{${i++}}`);
}

const files = ROOTS.flatMap((r) => walk(join(projectDir, r), []));
for (const abs of files) {
  const file = relative(projectDir, abs).replace(/\\/g, "/");
  if (SKIP_FILES.some((re) => re.test(file))) continue;
  const text = readFileSync(abs, "utf8");
  if (!THAI.test(text)) continue;
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);

  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (THAI.test(node.text) && !isSkipped(node, file)) add(node.text, "exact", file, sf, node);
    } else if (ts.isTemplateExpression(node)) {
      if (!isSkipped(node, file)) add(templatePattern(node), "pattern", file, sf, node);
    } else if (ts.isJsxText(node)) {
      const v = jsxTextValue(node.text);
      if (THAI.test(v)) add(v, "exact", file, sf, node);
    } else if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
      !(ts.isBinaryExpression(node.parent) && node.parent.operatorToken.kind === ts.SyntaxKind.PlusToken)) {
      const parts = [];
      concatParts(node, parts);
      if (parts.some((p) => p.lit !== undefined && THAI.test(p.lit)) && parts.some((p) => p.ph || p.templ)) {
        const s = renumber(parts.map((p) => (p.ph ? "{9}" : p.lit)).join(""));
        if (!isSkipped(node, file)) add(s, "pattern", file, sf, node);
      }
    }
    // JSX element whose children mix text and {expressions} → React splits them into sibling text nodes
    if (ts.isJsxElement(node)) {
      const kids = node.children;
      const hasText = kids.some((k) => ts.isJsxText(k) && THAI.test(k.text));
      const hasExpr = kids.some((k) => ts.isJsxExpression(k) && k.expression);
      if (hasText && hasExpr) {
        let s = "";
        let ok = true;
        for (const k of kids) {
          if (ts.isJsxText(k)) s += jsxTextValue(k.text);
          else if (ts.isJsxExpression(k)) {
            if (!k.expression) continue;
            const ex = k.expression;
            if (ts.isStringLiteral(ex) || ts.isNoSubstitutionTemplateLiteral(ex)) s += ex.text;
            else s += "{9}";
          } else ok = false; // nested element: React keeps it as a separate node
        }
        if (ok) add(renumber(s), "pattern", file, sf, node);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// ข้อมูลเมนูโรงอาหาร (lib/data/mock/*.json) แสดงบนหน้าจอด้วย
for (const name of readdirSync(join(projectDir, "lib/data/mock")).filter((f) => f.endsWith(".json"))) {
  const walkJson = (x, key) => {
    if (typeof x === "string") {
      const s = norm(x);
      if (key !== "source" && key !== "id" && !/^[a-z0-9]+(-\S*)+$/i.test(s) /* รหัสร้าน เช่น import-s6-… */ && THAI.test(s) && !entries.has(s)) entries.set(s, { src: s, kind: "exact", refs: [{ file: `lib/data/mock/${name}`, line: 0, ctx: key ?? "" }] });
    } else if (Array.isArray(x)) x.forEach((v) => walkJson(v, key));
    else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) walkJson(v, k);
  };
  walkJson(JSON.parse(readFileSync(join(projectDir, "lib/data/mock", name), "utf8")));
}

const list = [...entries.values()];
const dict = JSON.parse(readFileSync(join(projectDir, "lib/i18n/en.json"), "utf8"));
const have = new Set([...Object.keys(dict.exact), ...Object.keys(dict.patterns)].map(norm));
const missing = list.filter((e) => !have.has(e.src));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(missing, null, 1), "utf8");
for (const e of missing) console.log(`${e.refs[0].file}:${e.refs[0].line}  [${e.kind}]  ${e.src}`);
console.log(`
ข้อความไทยในโค้ด ${list.length} รายการ · ยังไม่มีคำแปล ${missing.length}`);
process.exit(missing.length ? 1 : 0);
