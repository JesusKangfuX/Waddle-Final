-- Waddle · migration v2-7: ปุ่ม "รีเซ็ตข้อมูลเดโม" ในหน้าตั้งค่า (โหมด supabase) · แจ้งคนรับงานเมื่อโอนอัตโนมัติ (D-101)
-- พบจาก flow บนฐานจริง 9 ธ.ค. (lang, handoff) · รันซ้ำได้

-- รีเซ็ตทั้งฐานเหมือนปุ่มใน mock · กดได้เฉพาะบัญชีตัวอย่าง (uuid ของ seed) และต้องเปิด ALLOW_DEMO_RPC (demo: true ใน rpc-registry)
-- p_mode: user | ant | shop (shop = เปิดร้านตัวอย่าง "คุกกี้บ้านฟ้า" + ออเดอร์ย้อนหลัง เหมือน mock)
create or replace function public.demo_reset_by(p_actor uuid, p_mode text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_shop text;
begin
  if p_actor is null or p_actor::text not like '00000000-0000-4000-8000-%' then raise exception 'รีเซ็ตข้อมูลเดโมได้เฉพาะบัญชีตัวอย่าง'; end if;
  perform _require(p_actor);
  if p_mode is not null and p_mode not in ('user', 'ant', 'shop') then raise exception 'โหมดไม่ถูกต้อง'; end if;
  perform demo_reset();
  if p_mode is not null then
    insert into user_prefs (user_id, role) values (p_actor, p_mode) on conflict (user_id) do update set role = excluded.role;
  end if;
  if p_mode = 'shop' and not exists (select 1 from stores where owner_id = p_actor) and can_sell(p_actor) then
    insert into stores (id, name, category, tagline, location, rating, rating_count, eta_min, fee, distance_m, is_open, open_hours, tone,
                        photo, is_example, owner_id, homemade, preorder, delivery, pickup_point_id, allergens)
    values (gen_id('shop'), 'คุกกี้บ้านฟ้า', 'dessert', 'คุกกี้โฮมเมด อบสดทุกเช้า', 'ร้านนักศึกษา · รับที่หน้าหอสมุด', 4.9, 12, 10, 0, 320, true,
            'สั่งล่วงหน้าได้ถึง 20:00 น.', 'grass', '/products/cookie.jpg', false, p_actor, true, true, 'pickup', 'pp-library', 'แป้งสาลี นม ไข่ ถั่ว')
    returning id into v_shop;
    perform seed_shop_demo(p_actor);
  end if;
end $$;

-- ปิดงานหมดเวลา + สินค้าตลาดที่ติดจองกลับมาว่าง + โอนอัตโนมัติเมื่อเลยเวลา (แจ้งทั้งสองฝ่ายเหมือน mock)
create or replace function public._sweep_expired()
returns boolean language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_changed boolean := false;
begin
  for r in
    select id, requester_id, title, listing_id from tasks
    where status = 'open' and expires_at is not null and expires_at <= now()
    for update skip locked
  loop
    update tasks set status = 'expired', updated_at = now(),
      closed_reason = 'ไม่มีคนรับงานภายในเวลาที่กำหนด งานปิดอัตโนมัติ'
    where id = r.id;
    update task_bids set status = 'closed' where task_id = r.id and status = 'active';
    if r.listing_id is not null then update listings set status = 'available' where id = r.listing_id and status = 'reserved'; end if;
    perform _event(r.id, 'expired');
    perform _notify(r.requester_id, 'ไม่มีคนรับงาน',
      '"' || r.title || '" ถูกนำออกจากบอร์ดแล้ว โพสต์ใหม่ได้จากประวัติ', '/tasks/' || r.id);
    v_changed := true;
  end loop;

  for r in
    select id, requester_id, title from service_requests
    where status = 'open' and expires_at < now()
    for update skip locked
  loop
    update service_requests set status = 'expired' where id = r.id;
    update offers set status = 'closed' where request_id = r.id and status = 'active';
    perform _notify(r.requester_id, 'หมดเวลา ไม่มีใครเสนอราคาที่ถูกเลือก',
      '"' || r.title || '" ถูกนำออกจากบอร์ดแล้ว', '/request/' || r.id);
    v_changed := true;
  end loop;

  for r in
    select id, requester_id, ant_id, title, thread_id from tasks
    where status = 'delivered' and auto_release_at is not null and auto_release_at <= now()
    for update skip locked
  loop
    update tasks set auto_released = true where id = r.id;
    perform _system_message(r.thread_id, 'คนฝากไม่ได้ตอบภายใน 12 ชม. · ระบบโอนเงินให้อัตโนมัติ');
    perform _release_funds(r.id);
    perform _notify(r.requester_id, 'ระบบโอนเงินอัตโนมัติแล้ว', '"' || r.title || '" — ไม่ได้ยืนยันหรือแจ้งปัญหาภายใน 12 ชม.', '/tasks/' || r.id);
    if r.ant_id is not null then
      perform _notify(r.ant_id, 'ได้รับเงินแล้ว (โอนอัตโนมัติ)', '"' || r.title || '" — อีกฝ่ายไม่ได้ตอบภายใน 12 ชม.', '/ant/jobs/' || r.id);
    end if;
    v_changed := true;
  end loop;
  return v_changed;
end $$;

revoke execute on function public.demo_reset_by(uuid, text), public._sweep_expired() from public, anon, authenticated;
grant execute on function public.demo_reset_by(uuid, text), public._sweep_expired() to service_role;
