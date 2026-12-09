-- ฟรีแลนซ์อัปเดตเองแบบเรียลไทม์: บอร์ดงาน · ข้อเสนอ · บริการ · ใบเสนอราคา/คำขอใบเสนอราคา
-- Realtime ส่ง INSERT/UPDATE ตาม RLS ของคนที่ฟัง (ข้อเสนอของคนอื่นไม่หลุด) · DELETE ส่งมาแค่ primary key
do $$
declare t text;
begin
  foreach t in array array['job_posts','proposals','gigs','quotes','quote_requests'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
