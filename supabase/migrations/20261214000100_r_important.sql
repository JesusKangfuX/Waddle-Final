-- Waddle · D-138: แก้บัคระดับสำคัญจากรายงานตรวจรอบ R (R-02 R-03 R-11 R-12 R-30 R-34)
-- ฝั่งเว็บ/หน้าจอแก้แล้วในโค้ด: R-13 R-18 R-21 R-23 R-24 · R-35 แก้ในไฟล์ migration เดิม (pg_temp.patch)
-- รันซ้ำได้ (patch ข้ามจุดที่แก้แล้ว · create or replace)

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

/* ================================================================== */
/* R-12 · แอดมินเห็นว่าใครถูกระงับ (user_summary_view ไม่มี suspended_at)  */
/* ================================================================== */
create or replace function public.admin_list_suspended(p_actor uuid)
returns table (user_id uuid, suspended_at timestamptz, reason text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform _require(p_actor, 'admin');
  return query select p.id, p.suspended_at, p.suspended_reason from profiles p where p.suspended_at is not null order by p.suspended_at desc;
end $$;
revoke all on function public.admin_list_suspended(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_suspended(uuid) to service_role;

/* ================================================================== */
/* R-11 · ออเดอร์ร้านนักศึกษาที่ไม่จ่ายใน 15 นาที → ยกเลิก + คืนสต็อก       */
/* (คืนสต็อกผ่าน trigger tasks_restock เมื่อสถานะเป็น cancelled)          */
/* ================================================================== */
select pg_temp.patch('public._sweep_expired()',
  $o$  -- รับงานแล้วคนฝากไม่จ่ายใน 15 นาที → งานกลับขึ้นบอร์ด (ไม่รวมฟรีแลนซ์ คำขอ ออเดอร์ร้านนักศึกษา และตลาด)$o$,
  $n$  -- R-11: ออเดอร์ร้านนักศึกษากดสั่งแล้วไม่จ่ายใน 15 นาที → ยกเลิกอัตโนมัติ (เดิมค้างตลอดไปและกันสต็อกไว้)
  for r in
    select t.id, t.requester_id, t.title, t.thread_id from tasks t
    where t.status = 'awaiting_payment' and t.kind <> 'freelance' and t.id !~ '^t-\d{4}$'
      and exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null)
      and coalesce((select max(e.at) from task_events e where e.task_id = t.id and e.status = 'awaiting_payment'), t.updated_at)
          < now() - interval '15 minutes'
    for update of t skip locked
  loop
    update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
      closed_reason = 'ไม่ได้ชำระเงินภายใน 15 นาที ออเดอร์ยกเลิกอัตโนมัติ'
    where id = r.id;
    perform _event(r.id, 'cancelled');
    perform _system_message(r.thread_id, 'ไม่ได้ชำระเงินภายใน 15 นาที ออเดอร์ยกเลิกอัตโนมัติ');
    perform _notify(r.requester_id, 'ออเดอร์ถูกยกเลิก',
      '"' || r.title || '" — ไม่ได้ชำระเงินภายใน 15 นาที ออเดอร์ยกเลิกอัตโนมัติ · สั่งใหม่ได้เลย', '/tasks/' || r.id);
    v_changed := true;
  end loop;

  -- รับงานแล้วคนฝากไม่จ่ายใน 15 นาที → งานกลับขึ้นบอร์ด (ไม่รวมฟรีแลนซ์ คำขอ ออเดอร์ร้านนักศึกษา และตลาด)$n$);

/* ================================================================== */
/* R-30 · คนรับงานส่งใบเสร็จแล้วถอนตัว → ล้างใบเสร็จ/รูปส่งของ คืนงบค่าของเดิม */
/* R-34 · ออเดอร์ตลาดแบบนัดรับเอง ผู้ขายถอนตัว = ยกเลิกออเดอร์ (ไม่ขึ้นบอร์ด) */
/* ================================================================== */
select pg_temp.patch('public._runner_left(text,text,text,text)',
  $o$  update tasks set ant_id = null, thread_id = null, round_id = null, status = 'open', updated_at = now(),$o$,
  $n$  update tasks set ant_id = null, thread_id = null, round_id = null, status = 'open', updated_at = now(),
      receipt = null, handoff_photo = null, handoff = null, auto_release_at = null, ready_at = null, -- R-30
      items_total = coalesce((t.receipt->>'budget')::integer, t.items_total),$n$);

select pg_temp.patch('public._runner_left(text,text,text,text)',
  $o$  if v_was_paid then perform _refund_holds(t.id); end if;
$o$,
  $n$  if v_was_paid then perform _refund_holds(t.id); end if;

  -- R-34: ผู้ขายส่งของเอง (นัดรับเอง) → ถอนตัว = ยกเลิกออเดอร์ · ประกาศกลับมาเปิดขาย
  if t.kind = 'market' and t.listing_id is not null and v_ant is not null
     and exists (select 1 from listings l where l.id = t.listing_id and l.seller_id = v_ant) then
    update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
      closed_reason = 'ผู้ขายยกเลิกออเดอร์' || case when v_was_paid then ' · คืนเงินเต็มจำนวนแล้ว' else '' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    update listings set status = 'available' where id = t.listing_id and status = 'reserved';
    perform _system_message(t.thread_id, _user_name(v_ant) || ' ยกเลิกออเดอร์นี้'
      || case when v_was_paid then ' · ระบบคืนเงินให้ผู้ซื้อเต็มจำนวนแล้ว' else '' end);
    perform _notify(t.requester_id, 'ผู้ขายยกเลิกออเดอร์',
      '"' || t.title || '"' || case when v_was_paid then ' · คืนเงินเต็มจำนวนแล้ว' else '' end, '/tasks/' || t.id);
    return;
  end if;
$n$);

/* ================================================================== */
/* R-03 · "ขายแล้ว" ไม่ยกเลิกออเดอร์ที่ผู้ซื้อจ่ายเงินแล้ว                  */
/* มีผู้ซื้อจ่ายแล้ว = ปิดไม่ได้ (ส่งของในแอปก่อน) · ยังไม่จ่าย = ยกเลิกให้   */
/* ================================================================== */
create or replace function public.set_listing_status(p_actor uuid, p_listing text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare l listings; r record;
begin
  perform _require(p_actor);
  select * into l from listings where id = p_listing for update;
  if not found then raise exception 'ไม่พบสินค้านี้'; end if;
  if l.seller_id <> p_actor then raise exception 'แก้ได้เฉพาะสินค้าของคุณ'; end if;
  if p_status not in ('available', 'reserved', 'sold') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  if p_status <> 'sold' and exists (select 1 from tasks where kind = 'market' and listing_id = l.id and status not in ('released', 'cancelled', 'expired')) then
    raise exception 'มีคนรับงานส่งของชิ้นนี้อยู่ — รองานจบหรือให้ผู้ซื้อยกเลิกก่อน';
  end if;
  if p_status = 'sold' and exists (select 1 from tasks where kind = 'market' and listing_id = l.id and status in ('paid', 'in_progress', 'delivered', 'disputed')) then
    raise exception 'มีผู้ซื้อจ่ายเงินแล้ว — ส่งของให้ผู้ซื้อในแอปก่อน ผู้ซื้อได้ของแล้วประกาศจะปิดเอง';
  end if;
  update listings set status = p_status, sold_count = sold_count + case when p_status = 'sold' and l.status <> 'sold' then 1 else 0 end where id = l.id;
  if p_status = 'sold' then
    -- ของชิ้นเดียว: ออเดอร์ที่ยังไม่จ่ายเงิน ยกเลิกทั้งหมด (B-95)
    for r in select * from tasks where kind = 'market' and listing_id = l.id and status in ('open', 'awaiting_payment') for update loop
      update tasks set status = 'cancelled', expires_at = null, updated_at = now(), closed_reason = 'ผู้ขายขายของชิ้นนี้ไปแล้ว'
      where id = r.id;
      perform _event(r.id, 'cancelled');
      perform _system_message(r.thread_id, 'ผู้ขายขายของชิ้นนี้ไปแล้ว · ออเดอร์นี้ถูกยกเลิก');
      perform _notify(r.requester_id, 'ของขายไปแล้ว', '"' || r.title || '" ถูกยกเลิก', '/tasks/' || r.id);
      if r.ant_id is not null and r.ant_id <> l.seller_id then
        perform _notify(r.ant_id, 'ออเดอร์ถูกยกเลิก', '"' || r.title || '" — ผู้ขายขายของไปแล้ว ไม่ต้องไปรับ', '/ant/jobs');
      end if;
    end loop;
  end if;
end $$;

-- ผู้ซื้อได้ของ (โอนเงินแล้ว) → ประกาศปิดเป็น "ขายแล้ว" อัตโนมัติ (แบบเดียวกับเดโม) · ผู้ขายไม่ต้องกดเอง
create or replace function public._market_sold_trg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'released' and old.status <> 'released' and new.kind = 'market' and new.listing_id is not null then
    update listings set status = 'sold', sold_count = sold_count + 1 where id = new.listing_id and status <> 'sold';
  end if;
  return new;
end $$;
drop trigger if exists tasks_market_sold on public.tasks;
create trigger tasks_market_sold after update of status on public.tasks
  for each row execute function public._market_sold_trg();

/* ================================================================== */
/* R-02 · เวลาเปิดร้าน: ตรวจรูปแบบ (เว้นว่าง = เปิดตลอด) · อ่าน "ถึง 20:00" ได้ */
/* ================================================================== */
create or replace function public._valid_open_hours(p text)
returns boolean language sql immutable as $$
  select coalesce(
    (select m[1]::int <= 24 and m[3]::int <= 24 and m[2]::int <= 59 and m[4]::int <= 59
     from regexp_match(coalesce(p, ''), '^\s*(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})(\s*น\.?)?\s*$') m),
    false)
$$;

select pg_temp.patch('public.update_shop(uuid,jsonb)',
  $o$  if v_patch ? 'openHours' and char_length(coalesce(v_patch->>'openHours', '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;$o$,
  $n$  if v_patch ? 'openHours' and char_length(coalesce(v_patch->>'openHours', '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;
  if v_patch ? 'openHours' and nullif(btrim(coalesce(v_patch->>'openHours', '')), '') is not null and not _valid_open_hours(v_patch->>'openHours') then raise exception 'ใส่เวลาแบบ 09:00–20:00 (เวลาเปิด–เวลาปิด)'; end if; -- R-02$n$);

select pg_temp.patch('public.create_shop(uuid,text,text,text,text,text,boolean,boolean,text,text)',
  $o$if char_length(coalesce(p_tagline, '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;$o$,
  $n$if char_length(coalesce(p_tagline, '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if nullif(btrim(coalesce(p_open_hours, '')), '') is not null and not _valid_open_hours(p_open_hours) then raise exception 'ใส่เวลาแบบ 09:00–20:00 (เวลาเปิด–เวลาปิด)'; end if; -- R-02$n$);

-- "สั่งล่วงหน้าได้ถึง 20:00 น." (ร้านเก่า) = ปิดรับ 20:00 เหมือนฝั่งหน้าจอ (lib/store-hours.ts) · เดิมอ่านไม่ออกแล้วถือว่าเปิดตลอด
create or replace function public._store_open_now(s stores)
returns boolean language plpgsql stable set search_path = public as $$
declare m text[]; v_open int; v_close int; v_now int;
begin
  if not s.is_open then return false; end if;
  v_now := extract(hour from now() at time zone 'Asia/Bangkok')::int * 60 + extract(minute from now() at time zone 'Asia/Bangkok')::int;
  m := regexp_match(coalesce(s.open_hours, ''), '(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})');
  if m is null then
    m := regexp_match(coalesce(s.open_hours, ''), 'ถึง\s*(\d{1,2})[:.](\d{2})');
    if m is null then return true; end if;
    return v_now < m[1]::int * 60 + m[2]::int;
  end if;
  v_open := m[1]::int * 60 + m[2]::int;
  v_close := m[3]::int * 60 + m[4]::int;
  if v_open = v_close then return true; end if;
  return case when v_open < v_close then v_now >= v_open and v_now < v_close else v_now >= v_open or v_now < v_close end;
end $$;
revoke all on function public._store_open_now(stores) from public, anon, authenticated;
grant execute on function public._store_open_now(stores) to service_role;

-- ข้อมูลเดโม: ร้านคุกกี้บ้านพลอยใช้เวลาเปิดจริง (ถอดพรีออเดอร์ไปแล้ว คำว่า "สั่งล่วงหน้า" ไม่มีความหมาย)
do $demo$
declare f regprocedure; d text;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('demo_reset', 'demo_reset_by') and p.prosrc like '%สั่งล่วงหน้าได้ถึง 20:00 น.%'
  loop
    d := replace(pg_get_functiondef(f), E'\r', '');
    execute replace(d, '''สั่งล่วงหน้าได้ถึง 20:00 น.''', '''09:00–20:00 น.''');
  end loop;
end $demo$;
update stores set open_hours = '09:00–20:00 น.' where open_hours = 'สั่งล่วงหน้าได้ถึง 20:00 น.';

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(text, text, text);
