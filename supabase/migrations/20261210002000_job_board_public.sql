-- บอร์ดงานฟรีแลนซ์: คนที่ยังไม่ล็อกอินดูโพสต์ที่เปิดรับข้อเสนอได้ (เหมือนหน้าบริการ)
-- เห็นเฉพาะโพสต์ status = 'open' · ข้อเสนอ (proposals) ยังเห็นเฉพาะเจ้าของโพสต์/ผู้เสนอ · ส่งข้อเสนอต้องล็อกอิน + ยืนยันบัตร
drop policy if exists job_posts_read_public on public.job_posts;
create policy job_posts_read_public on public.job_posts for select to anon using (status = 'open');
grant select on public.job_posts to anon;
