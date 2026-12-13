-- D-137 · บัคเล็กน้อยจากการทดสอบแบบผู้ใช้จุกจิก (P-08 ถึง P-19 แก้ฝั่งหน้าเว็บ)
-- ไฟล์นี้: รายการ "เติมเงินครั้งแรก (ตัวอย่าง)" ของฟ้าขึ้นก่อนรายการจ่ายทุกอัน · มีผลหลังกด "เริ่มข้อมูลเดโมใหม่" · รันซ้ำได้

create or replace function public._demo_seed_credit_history()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_me constant uuid := '00000000-0000-4000-8000-000000000001';
  v_spent integer;
begin
  -- งานตัวอย่าง (t-1234) ที่จ่ายแล้ว และยังไม่ได้ยกเลิก/คืนเงิน
  update tasks set paid_with = 'credit'
  where requester_id = v_me and id ~ '^t-[0-9]{4}$'
    and status in ('paid', 'in_progress', 'delivered', 'released', 'disputed')
    and total - coalesce(coupon_amount, 0) > 0;
  insert into credit_entries (id, user_id, label, amount, task_id, at)
  select 'cr-seed-' || t.id, v_me, 'จ่าย “' || t.title || '” (DEMO)', -(t.total - coalesce(t.coupon_amount, 0)), t.id,
         least(t.created_at + interval '2 minutes', now())
  from tasks t
  where t.requester_id = v_me and t.id ~ '^t-[0-9]{4}$' and t.paid_with = 'credit'
    and t.status in ('paid', 'in_progress', 'delivered', 'released', 'disputed')
    and t.total - coalesce(t.coupon_amount, 0) > 0
  on conflict (id) do nothing;
  select coalesce(-sum(amount), 0)::integer into v_spent from credit_entries where user_id = v_me and id like 'cr-seed-%';
  -- เติมเงินตั้งต้นต้องมาก่อนรายการจ่ายทุกอัน (เดิมงานซักผ้าตัวอย่างจ่ายก่อนเติมเงิน ดูเหมือนจ่ายตอนกระเป๋าว่าง)
  update credit_entries set amount = 250 + v_spent,
    at = least(at, coalesce((select min(at) - interval '1 hour' from credit_entries where user_id = v_me and id like 'cr-seed-%'), at))
  where id = 'cr-seed' and user_id = v_me;
end $$;
revoke all on function public._demo_seed_credit_history() from public, anon, authenticated;
