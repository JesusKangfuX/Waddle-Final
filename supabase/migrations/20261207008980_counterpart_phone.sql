-- Waddle · migration 8980: เบอร์ของอีกฝ่ายในงานที่จ่ายแล้ว (ปุ่ม "โทรหา" ในแชท)
-- เดิม user_summary_view ไม่มีเบอร์เลย → ผู้ฝากกดโทรหามดหลังจ่ายแล้วขึ้น "ไม่มีเบอร์ในระบบ"
-- กติกาเดียวกับเบอร์ติดต่อในงาน (task_private, D-019, NFR-05): เห็นเฉพาะคู่ผู้ฝาก↔มดของงานที่ จ่ายแล้ว/กำลังทำ/ส่งแล้ว/มีข้อพิพาท
-- นอกนั้น (คนทั่วไป คนนอก งานที่ยังไม่จ่ายหรือปิดไปแล้ว เบอร์ของตัวเอง) ได้ null · รันซ้ำได้ ไม่มีคำสั่งลบ

create or replace function public.counterpart_phone(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select a.phone
  from public.accounts a
  where a.user_id = p_user
    and p_user <> (select auth.uid())
    and exists (
      select 1 from public.tasks t
      where t.status in ('paid', 'in_progress', 'delivered', 'disputed')
        and ((t.requester_id = (select auth.uid()) and t.ant_id = p_user)
          or (t.ant_id = (select auth.uid()) and t.requester_id = p_user))
    );
$$;

-- วิวใช้สิทธิ์ของคนอ่าน (security_invoker) → คนอ่านต้องเรียกฟังก์ชันได้ · anon ได้ null เสมอ (ไม่มี auth.uid())
revoke execute on function public.counterpart_phone(uuid) from public;
grant execute on function public.counterpart_phone(uuid) to anon, authenticated, service_role;

-- เพิ่มคอลัมน์ phone ท้ายวิว (คอลัมน์เดิมคงลำดับ — create or replace view เพิ่มท้ายได้ สิทธิ์ของวิวคงเดิม)
create or replace view public.user_summary_view with (security_invoker = true) as
select id, name, faculty, year, tone, rating, review_count, ant_jobs_done, verified, joined_at, bio, avatar,
  public.counterpart_phone(id) as phone
from public.profiles;
