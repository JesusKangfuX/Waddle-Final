/**
 * อัปโหลดไฟล์ (data URL จากหน้าจอ) ขึ้น Supabase Storage — docs/BACKEND.md ข้อ 8
 * เจ้าของไฟล์: fork D2 · ใช้ร่วมกับ D1 (รูปบัตร รูปส่งของ) และ D2 (เสียง รูปโปรไฟล์ แบนเนอร์)
 *
 * | bucket   | public | path                 |
 * | avatars  | ✓      | <userId>/<file>      |
 * | banners  | ✓      | <userId>/<file>      |
 * | handoff  |        | <taskId>/<file>      |
 * | voice    |        | <threadId>/<file>    |
 * | id-docs  |        | <userId>/<file>      |
 * | evidence |        | <taskId>/<file>      |  รูปหลักฐานตอนแจ้งปัญหา (คนในงาน + แอดมิน)
 */
import { createClient } from "@/lib/supabase/client";

export type Bucket = "avatars" | "banners" | "handoff" | "voice" | "id-docs" | "evidence";

const PUBLIC_BUCKETS: ReadonlySet<Bucket> = new Set(["avatars", "banners"]);

/** แยก data URL เป็นชนิดไฟล์ + Blob (ใช้ได้ทั้ง base64 และ percent-encoded) */
export function dataUrlToBlob(dataUrl: string): { blob: Blob; contentType: string } {
  const m = /^data:([^;,]*)((?:;[^;,]*)*?)(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!m) throw new Error("ไฟล์ไม่ถูกต้อง");
  const contentType = m[1] || "application/octet-stream";
  const payload = m[4];
  let bytes: Uint8Array;
  if (m[3]) {
    const bin = atob(payload);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new TextEncoder().encode(decodeURIComponent(payload));
  }
  return { blob: new Blob([bytes as BlobPart], { type: contentType }), contentType };
}

/** นามสกุลไฟล์จากชนิด (ใช้ตั้งชื่อไฟล์ให้ตรงกับเนื้อไฟล์) */
export function extensionFor(contentType: string): string {
  const t = contentType.toLowerCase().split(";")[0].trim();
  const map: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
  };
  return map[t] ?? "bin";
}

/** ชื่อไฟล์ไม่ซ้ำ: <เวลา>-<สุ่ม>.<นามสกุล> */
export function uniqueFileName(contentType: string): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${extensionFor(contentType)}`;
}

/**
 * อัปโหลด data URL ไปที่ <bucket>/<path> (ห้ามทับไฟล์เดิม)
 * คืน path ภายใน bucket — ส่ง path นี้ให้ RPC (เช่น deliver_job p_photo, send_voice_message p_path)
 * ถ้า path ลงท้ายด้วย "/" จะตั้งชื่อไฟล์ให้เอง
 */
export async function uploadDataUrl(bucket: Bucket, path: string, dataUrl: string): Promise<string> {
  const { blob, contentType } = dataUrlToBlob(dataUrl);
  const fullPath = path.endsWith("/") ? `${path}${uniqueFileName(contentType)}` : path;
  const { data, error } = await createClient().storage.from(bucket).upload(fullPath, blob, { contentType, upsert: false });
  if (error) {
    const msg = error.message || "";
    if (/size|too large|exceeded/i.test(msg)) throw new Error("ไฟล์ใหญ่เกินไป ลองไฟล์ที่เล็กลง");
    if (/mime|type/i.test(msg)) throw new Error("ชนิดไฟล์นี้อัปโหลดไม่ได้");
    if (/row-level|policy|unauthorized|403/i.test(msg)) throw new Error("ไม่มีสิทธิ์อัปโหลดไฟล์นี้");
    throw new Error("อัปโหลดไฟล์ไม่สำเร็จ ลองอีกครั้ง");
  }
  return data?.path ?? fullPath;
}

/** URL สาธารณะ (ใช้ได้เฉพาะ bucket avatars / banners) */
export function publicUrl(bucket: Bucket, path: string): string {
  if (!PUBLIC_BUCKETS.has(bucket)) throw new Error(`bucket ${bucket} ไม่ใช่ public — ใช้ signedUrl()`);
  return createClient().storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** URL ชั่วคราวสำหรับไฟล์ใน bucket ส่วนตัว — คืน undefined ถ้าไม่มีสิทธิ์/ไม่พบไฟล์ */
export async function signedUrl(bucket: Bucket, path: string, seconds = 3600): Promise<string | undefined> {
  if (!path) return undefined;
  if (/^(https?:|data:)/.test(path)) return path;
  const { data, error } = await createClient().storage.from(bucket).createSignedUrl(path, seconds);
  if (error) return undefined;
  return data?.signedUrl;
}

/**
 * รูปที่คนอื่นเห็นได้ (รูปสินค้า โปสเตอร์กิจกรรม รูปผลงาน) → อัปโหลดขึ้น banners/<userId>/ แล้วคืน URL สาธารณะ
 * data URL = อัปโหลดใหม่ · URL/พาธเดิม (http, /…) = ใช้ต่อ · ว่าง = undefined
 * ฐานตรวจซ้ำว่า URL อยู่ในโฟลเดอร์ของผู้ใช้คนนั้นจริง (_own_public_image)
 */
export async function publicImage(userId: string, src: string | undefined | null): Promise<string | undefined> {
  if (!src) return undefined;
  if (!src.startsWith("data:")) return src;
  const path = await uploadDataUrl("banners", `${userId}/`, src);
  return publicUrl("banners", path);
}
