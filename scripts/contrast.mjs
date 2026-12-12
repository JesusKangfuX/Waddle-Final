// ตรวจ contrast AA (≥ 4.5:1) ของทุกคู่สีข้อความที่อนุญาตใน DESIGN.md โดยอ่าน token จาก app/globals.css
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
// แยกโหมดสว่าง/มืด (เดิมอ่านรวมกัน ค่าโหมดมืดทับโหมดสว่าง → ผลผิด · B-104/B-85)
const darkStart = css.indexOf("html.dark {");
const darkEnd = css.indexOf("}", darkStart);
const read = (text) => Object.fromEntries([...text.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));
const light = read(darkStart >= 0 ? css.slice(0, darkStart) : css);
const dark = { ...light, ...(darkStart >= 0 ? read(css.slice(darkStart, darkEnd)) : {}) };
/** สีตัวหนังสือเข้มตายตัวบนพื้นสีสด (globals.css: html .bg-orange-500 .text-ink ฯลฯ) */
const FIXED_DARK = "#1f2a4a";

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const l = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const PAIRS = [
  ["ink", ["cream", "cream-deep", "white", "orange-500", "orange-100", "orange-50", "sky-300", "sky-100", "grass-500", "grass-300", "grass-100", "sun-400", "sun-100", "red-100", "cheek"]],
  ["ink-soft", ["cream", "white", "cream-deep", "red-100", "sun-100"]],
  ["ink-muted", ["cream", "white", "cream-deep", "orange-50"]],
  ["orange-700", ["cream", "white", "orange-100", "orange-50"]],
  ["sky-700", ["sky-100", "white"]],
  ["grass-700", ["grass-100", "white"]],
  ["sun-700", ["sun-100", "white"]],
  ["red-700", ["red-100", "white", "cream"]],
  ["white", ["ink", "ink-soft", "red-600", "red-700"]],
];

// พื้นสีสด: โหมดมืดใช้ตัวหนังสือเข้มตายตัว (ไม่ใช่ ink ที่กลายเป็นสีอ่อน)
const BRIGHT = new Set(["orange-500", "grass-500", "sun-400", "cheek"]);

let fail = 0;
for (const [mode, tokens] of [
  ["สว่าง", light],
  ["มืด", dark],
]) {
  console.log(`\n— โหมด${mode}`);
  for (const [fg, bgs] of PAIRS) {
    for (const bg of bgs) {
      const fgHex = mode === "มืด" && fg === "ink" && BRIGHT.has(bg) ? FIXED_DARK : tokens[fg];
      if (!fgHex || !tokens[bg]) {
        console.log(`? ไม่พบ token ${fg} หรือ ${bg}`);
        fail++;
        continue;
      }
      const r = ratio(fgHex, tokens[bg]);
      const ok = r >= 4.5;
      if (!ok) fail++;
      console.log(`${ok ? "✓" : "✗"} ${fg.padEnd(10)} on ${bg.padEnd(11)} ${r.toFixed(2)}:1`);
    }
  }
}
console.log(fail ? `\nไม่ผ่าน ${fail} คู่` : "\nผ่าน AA ทุกคู่");
process.exit(fail ? 1 : 0);
