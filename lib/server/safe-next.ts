/** รับเฉพาะ path ในเว็บเดียวกัน (กัน open redirect) — ใช้ใน /auth/callback และ /auth/confirm (B-22) */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  try {
    const u = new URL(next, "http://local.invalid");
    if (u.origin !== "http://local.invalid") return "/";
    // "/.//evil.com" ถูก URL ทำให้เป็น "//evil.com" → ถ้า path ขึ้นต้นด้วย // หรือมี \ ให้ทิ้ง
    if (u.pathname.startsWith("//") || u.pathname.includes("\\") || /%5c|%2f%2f/i.test(u.pathname.slice(0, 12))) return "/";
    const out = `${u.pathname}${u.search}${u.hash}`;
    return out.startsWith("/") && !out.startsWith("//") ? out : "/";
  } catch {
    return "/";
  }
}
