-- Waddle · migration 8: ปิดงานหมดเวลาทุกนาที (pg_cron, D-022) + Realtime
-- ฐานข้อมูลทดสอบในเครื่องไม่มี pg_cron → ข้ามส่วนนั้นไป migration ยังผ่าน

/* ---------- pg_cron: เรียก _sweep_expired() ทุก 1 นาที ---------- */
-- วิธีติดตั้งตามคู่มือ Supabase Cron: create extension pg_cron with schema pg_catalog
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron ไม่มีในฐานข้อมูลนี้ — ข้ามการตั้งงานปิดงานหมดเวลา';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  grant usage on schema cron to postgres;
  grant all privileges on all tables in schema cron to postgres;
  -- ลบงานชื่อเดิมก่อน (รันซ้ำได้)
  perform cron.unschedule(jobid) from cron.job where jobname = 'waddle-sweep-expired';
  perform cron.schedule('waddle-sweep-expired', '* * * * *', 'select public._sweep_expired()');
end $$;

/* ---------- Realtime: เพิ่มตารางเข้า publication supabase_realtime ---------- */
-- หน้าจอฟังการเปลี่ยนแปลงแล้วดึงข้อมูลใหม่ผ่านวิว (ไม่ใช้ค่า old ของแถว)
-- จึงไม่ต้องตั้ง replica identity full: Realtime ส่ง INSERT/UPDATE ตาม RLS ของคนที่ฟังอยู่แล้ว
-- (ข้อจำกัดของ Supabase: DELETE ไม่ผ่าน RLS และส่งมาแค่ primary key)
do $$
declare t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['messages','chat_threads','tasks','notifications','offers'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
