/**
 * ลบไฟล์ใน Supabase Storage ด้วย service role (ข้าม RLS)
 * ใช้หลังแอดมินตรวจเอกสารยืนยันตัวตน: เก็บแค่ผล ผู้ตรวจ วันที่ แล้วลบรูปทิ้ง (FR-30, NFR-05)
 * ลบไม่สำเร็จ = บันทึก log แต่ไม่ทำให้คำขอล้ม (ผลการตรวจบันทึกในฐานข้อมูลแล้ว)
 */
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** ดึงรายการ path จากผลของ review_verification / demo_approve_verification: { docPaths: string[] } */
export function docPathsOf(data: unknown): string[] {
  if (!data || typeof data !== "object" || Array.isArray(data)) return [];
  const paths = (data as { docPaths?: unknown }).docPaths;
  if (!Array.isArray(paths)) return [];
  return paths.filter((p): p is string => typeof p === "string" && p.length > 0 && !p.includes(".."));
}

export async function removeStorageObjects(bucket: string, paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const { error } = await createAdminClient().storage.from(bucket).remove(paths);
    if (error) console.error(`[storage-cleanup] ลบไฟล์ใน ${bucket} ไม่สำเร็จ (${paths.length} ไฟล์): ${error.message}`);
  } catch (e) {
    console.error(`[storage-cleanup] ลบไฟล์ใน ${bucket} ไม่สำเร็จ: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** ลบรูปเอกสารยืนยันตัวตนที่ตรวจเสร็จแล้ว */
export async function removeVerifiedDocs(data: unknown): Promise<void> {
  await removeStorageObjects("id-docs", docPathsOf(data));
}
