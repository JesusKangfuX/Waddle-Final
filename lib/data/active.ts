/**
 * เลือกแหล่งข้อมูลที่หน้าจอใช้ — ค่าเริ่มต้น mock (frontend ไม่เห็นความต่าง)
 * NEXT_PUBLIC_DATA_SOURCE=supabase + ตั้งค่า Supabase ครบ → ใช้ backend จริง (lib/data/supabase)
 */
import type { DataSource } from "@/lib/data/source";
import { data as mockData } from "@/lib/data/mock";
import { data as supabaseData } from "@/lib/data/supabase";
import { dataSourceMode } from "@/lib/supabase/env";

export const data: DataSource = dataSourceMode() === "supabase" ? supabaseData : mockData;
