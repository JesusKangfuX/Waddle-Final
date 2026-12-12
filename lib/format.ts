/** รูปแบบตัวเลข/เวลา ตาม docs/COPY.md */

export function baht(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded) ? rounded.toLocaleString("th-TH") : rounded.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `฿${text}`;
}

export function distance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters / 10) * 10} ม.`;
  return `${(meters / 1000).toFixed(1)} กม.`;
}

export function clock(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm} น.`;
}

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const TH_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

export function shortDate(iso: string): string {
  const d = new Date(iso);
  return `${TH_DAYS[d.getDay()]} ${d.getDate()} ${TH_MONTHS[d.getMonth()]}`;
}

export function dateTime(iso: string): string {
  return `${shortDate(iso)} · ${clock(iso)}`;
}

/** "5 นาทีที่แล้ว" แบบสั้น */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const min = Math.floor(diff / 60000);
  if (min < 1) return "เมื่อสักครู่";
  if (min < 60) return `${min} นาทีที่แล้ว`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} ชม.ที่แล้ว`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} วันที่แล้ว`;
  // B-100: เดิมนับเป็นวันไปเรื่อย ๆ ("365 วันที่แล้ว")
  if (day < 365) return `${Math.floor(day / 30)} เดือนที่แล้ว`;
  return `${Math.floor(day / 365)} ปีที่แล้ว`;
}

/** "ลงเมื่อ …" / "แก้ไขเมื่อ …" — timeAgo ขึ้นต้นด้วย "เมื่อสักครู่" ได้ → ไม่ให้คำว่า "เมื่อ" ซ้ำ (B-100) */
export function whenAgo(prefix: string, iso: string, now?: number): string {
  const t = timeAgo(iso, now);
  return t === "เมื่อสักครู่" ? `${prefix}${t.replace(/^เมื่อ/, "")}` : `${prefix} ${t}`;
}

const LEADING_VOWELS = new Set(["เ", "แ", "โ", "ใ", "ไ"]);

/** อักษรย่อสำหรับ Avatar: ข้ามสระหน้า (เ แ โ ใ ไ) ให้ได้พยัญชนะตัวแรก */
export function initialOf(name: string): string {
  const chars = Array.from(name.trim());
  const first = chars.find((c) => !LEADING_VOWELS.has(c));
  return (first ?? chars[0] ?? "?").toUpperCase();
}
