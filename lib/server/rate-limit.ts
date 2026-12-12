/**
 * จำกัดจำนวนครั้งแบบง่าย (หน้าต่างเวลาเลื่อน เก็บในหน่วยความจำของ instance นั้น) — B-26
 * บน serverless (Vercel) แต่ละ instance นับแยกกัน จึงเป็นด่านกันยิงรัว ๆ ไม่ใช่ตัวกันที่สมบูรณ์
 * (ถ้าต้องการแบบเข้ม ใช้ Upstash/Vercel KV หรือ Vercel Firewall rate limit เพิ่ม)
 */
import type { NextRequest } from "next/server";

const buckets = new Map<string, number[]>();
const MAX_KEYS = 5000;

/** true = ผ่าน · false = เกินจำนวนครั้งในช่วงเวลานี้ */
export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > MAX_KEYS) {
    for (const [k, v] of buckets) {
      if (v.every((t) => now - t >= windowMs)) buckets.delete(k);
      if (buckets.size <= MAX_KEYS / 2) break;
    }
  }
  return true;
}

export function clientIp(request: NextRequest | Request): string {
  const h = request.headers;
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}
