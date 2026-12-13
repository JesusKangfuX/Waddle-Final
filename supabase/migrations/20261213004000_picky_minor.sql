-- D-137 · บัคเล็กน้อยจากการทดสอบแบบผู้ใช้จุกจิก (P-08 ถึง P-19 แก้ฝั่งหน้าเว็บ)
-- ไฟล์นี้: (1) "เติมเงินครั้งแรก (ตัวอย่าง)" ของฟ้าขึ้นก่อนรายการจ่ายทุกอัน (มีผลหลังกด "เริ่มข้อมูลเดโมใหม่") · (2) B-135 ชื่อสถานที่ประกาศขอยืมยาวไม่เกิน 80 ตัวอักษร · รันซ้ำได้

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

/* ================================================================== */
/* B-135 · ช่องสถานที่ของประกาศขอยืมไม่จำกัดความยาว (ฝั่งเว็บกรองคำแล้วใน rpc-registry)            */
/* ================================================================== */
create or replace function pg_temp.patch(p_fn text, p_old text, p_new text) returns void language plpgsql as $$
declare
  d text := replace(pg_get_functiondef(p_fn::regprocedure), E'\r', '');
  o text := replace(p_old, E'\r', '');
  n text := replace(p_new, E'\r', '');
begin
  if position(n in d) > 0 then return; end if;
  if position(o in d) = 0 then raise exception 'patch %: ไม่พบจุดที่จะแก้', p_fn; end if;
  execute replace(d, o, n);
end $$;

select pg_temp.patch('public.create_request(uuid,text,text,text,jsonb,text,integer)',
  $o$  if coalesce(trim(p_place->>'label'), '') = '' then raise exception 'ระบุสถานที่'; end if;$o$,
  $n$  if coalesce(trim(p_place->>'label'), '') = '' then raise exception 'ระบุสถานที่'; end if;
  if char_length(trim(p_place->>'label')) > 80 then raise exception 'ชื่อสถานที่ยาวเกิน 80 ตัวอักษร'; end if; -- B-135$n$);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(text, text, text);
