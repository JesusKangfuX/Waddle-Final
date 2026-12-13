-- D-131 · แก้บัคระดับสำคัญจากรายงานตรวจ 12 ธ.ค.
-- (B-09 B-10 B-11 B-12 B-21 B-33 B-40 B-41 B-44 B-45 B-48 B-52 B-54 B-57 B-68 B-76 B-84 B-95 B-97 B-101 B-102 B-105 B-107 B-118 B-120 B-125)

-- ตัวช่วยแก้ฟังก์ชันเดิมแบบแทนข้อความ (ใช้เฉพาะในไฟล์นี้) — ไม่เจอจุดที่จะแก้ = หยุดทั้งไฟล์
-- ตัด \r ทั้งโค้ดฟังก์ชันเดิมและข้อความที่จะแทน (คัดลอกไฟล์ผ่าน Windows อาจกลายเป็น CRLF)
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
/* B-45 · เวลาเปิด-ปิดร้าน (เวลาไทย) บังคับทุกร้าน รวมร้านนักศึกษา        */
/* ================================================================== */
create or replace function public._store_open_now(s stores)
returns boolean language plpgsql stable set search_path = public as $$
declare m text[]; v_open int; v_close int; v_now int;
begin
  if not s.is_open then return false; end if;
  m := regexp_match(coalesce(s.open_hours, ''), '(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})');
  if m is null then return true; end if;
  v_open := m[1]::int * 60 + m[2]::int;
  v_close := m[3]::int * 60 + m[4]::int;
  if v_open = v_close then return true; end if;
  v_now := extract(hour from now() at time zone 'Asia/Bangkok')::int * 60 + extract(minute from now() at time zone 'Asia/Bangkok')::int;
  return case when v_open < v_close then v_now >= v_open and v_now < v_close else v_now >= v_open or v_now < v_close end;
end $$;
revoke all on function public._store_open_now(stores) from public, anon, authenticated;
grant execute on function public._store_open_now(stores) to service_role;

select pg_temp.patch('public.cart_add(uuid,text,text,jsonb,integer,text,boolean)',
  $o$if not s.is_open and not s.preorder then raise exception 'ร้านปิดอยู่ตอนนี้'; end if;$o$,
  $n$if not _store_open_now(s) then raise exception 'ร้านปิดอยู่ตอนนี้ สั่งได้เมื่อร้านเปิด'; end if;$n$);
select pg_temp.patch('public.checkout_cart(uuid,text,integer,text)',
  $o$if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;$o$,
  $n$if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;
  if not _store_open_now(s) then raise exception 'ร้านปิดแล้ว สั่งได้เมื่อร้านเปิด'; end if;$n$);

/* ================================================================== */
/* B-09 · คืนสต็อกสินค้า/ที่นั่งรอบสั่งรวมเมื่องานจบก่อนส่งของ            */
/* (ยกเลิก หมดเวลา ไม่จ่าย ร้าน/คนรับงานยกเลิก) · คนหิ้วรอบหลุด = คืนที่นั่ง  */
/* ================================================================== */
create or replace function public._task_restock_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_closed boolean;
begin
  v_closed := new.status in ('cancelled', 'expired') and old.status in ('open', 'awaiting_payment', 'paid', 'in_progress');
  if v_closed then
    update menu_items mi set stock = mi.stock + n.qty
    from (select menu_item_id, sum(qty)::integer as qty from task_items
          where task_id = new.id and menu_item_id is not null group by 1) n
    where mi.id = n.menu_item_id and mi.stock is not null;
  end if;
  if old.round_id is not null and (new.round_id is null or v_closed) then
    update order_rounds set slots_left = slots_left + 1 where id = old.round_id;
  end if;
  return new;
end $$;
drop trigger if exists tasks_restock on public.tasks;
create trigger tasks_restock after update of status, round_id on public.tasks
  for each row execute function public._task_restock_trg();

/* ================================================================== */
/* B-11 B-12 B-54 B-97 · คนรับงานออกจากงาน / เปลี่ยนคนรับงาน              */
/* ================================================================== */
-- รอบสั่งรวม: คนหิ้วรอบหลุด/ไม่จ่ายใน 15 นาที → ยกเลิกออเดอร์ (ไม่กลับขึ้นบอร์ดเป็นงานเดี่ยวค่าหิ้ว ฿4–5)
create or replace function public._runner_left(p_task text, p_by text, p_reason text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_ant uuid;
  v_was_paid boolean;
  v_urgency text;
begin
  select * into t from tasks where id = p_task;
  v_ant := t.ant_id;
  v_was_paid := t.status in ('paid', 'in_progress');
  insert into runner_changes (task_id, ant_id, by, reason, note)
  values (t.id, v_ant, p_by, p_reason, nullif(trim(coalesce(p_note, '')), ''));
  if v_was_paid then perform _refund_holds(t.id); end if;

  if t.round_id is not null then
    update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
      closed_reason = case when p_reason = 'unpaid' then 'ไม่ได้ชำระเงินภายใน 15 นาที · ออเดอร์ในรอบสั่งรวมถูกยกเลิก'
                           else 'คนหิ้วรอบถอนตัว · ออเดอร์ในรอบสั่งรวมถูกยกเลิก' end
        || case when v_was_paid then ' · คืนเงินแล้ว' else '' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    perform _system_message(t.thread_id, case when p_reason = 'unpaid'
      then 'ไม่ได้ชำระเงินภายใน 15 นาที · ออเดอร์นี้ถูกยกเลิก สั่งใหม่ได้จากหน้าร้าน'
      else _user_name(v_ant) || ' ถอนตัวจากรอบนี้ · ออเดอร์ถูกยกเลิก' || case when v_was_paid then ' และคืนเงินแล้ว' else '' end end);
    perform _notify(t.requester_id, 'ออเดอร์ถูกยกเลิก',
      '"' || t.title || '"' || case when p_reason = 'unpaid' then ' — ไม่ได้ชำระเงินภายใน 15 นาที' else ' — คนหิ้วรอบถอนตัว' end
        || case when v_was_paid then ' · คืนเงินแล้ว' else '' end, '/tasks/' || t.id);
    return;
  end if;

  perform _system_message(t.thread_id, case when p_reason = 'unpaid'
    then 'ผู้ฝากยังไม่ได้ชำระเงินภายใน 15 นาที · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว' when p_by = 'ant'
    then _user_name(v_ant) || ' ถอนตัวจากงานนี้ · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว'
    else 'คนฝากขอเปลี่ยนคนรับงาน · ห้องแชทนี้ปิดแล้ว' end);

  if t.request_id is not null then
    update tasks set status = 'cancelled', updated_at = now(),
      closed_reason = case when p_by = 'ant' then 'คนรับงานถอนตัว — คำขอกลับขึ้นบอร์ดแล้ว'
                           else 'เปลี่ยนคนรับงาน — คำขอกลับขึ้นบอร์ดแล้ว' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    select urgency into v_urgency from service_requests where id = t.request_id;
    update service_requests set status = 'open', accepted_offer_id = null, task_id = null,
      opened_at = now(), expires_at = now() + make_interval(mins => _urgency_minutes(v_urgency))
    where id = t.request_id;
    update offers set status = 'withdrawn' where id = t.offer_id;
  else
    update tasks set ant_id = null, thread_id = null, round_id = null, status = 'open', updated_at = now(),
      expires_at = now() + make_interval(mins => _wait_minutes(t.kind))
    where id = t.id;
    perform _event(t.id, 'open');
  end if;

  perform _notify(t.requester_id,
    case when p_reason = 'unpaid' then 'ไม่ได้ชำระเงินภายใน 15 นาที งานกลับขึ้นบอร์ดแล้ว'
         when p_by = 'ant' then 'คนรับงานถอนตัว งานกลับขึ้นบอร์ดแล้ว' else 'เปลี่ยนคนรับงานแล้ว' end,
    '"' || t.title || '" รอคนใหม่รับงาน' || case when v_was_paid then ' · คืนเงินแล้ว จ่ายใหม่เมื่อมีคนรับ' else '' end,
    case when t.request_id is not null then '/request/' || t.request_id else '/tasks/' || t.id end);
  if p_by = 'requester' then
    if p_reason = 'unpaid' then
      perform _notify(v_ant, 'งานกลับขึ้นบอร์ดแล้ว', '"' || t.title || '" — ผู้ฝากไม่ได้จ่ายภายใน 15 นาที', '/ant');
    else
      perform _notify(v_ant, 'คนฝากเปลี่ยนคนรับงาน', '"' || t.title || '" ไม่ต้องทำต่อแล้ว', '/ant/jobs');
    end if;
  end if;
end $$;

-- เปลี่ยนคนรับงาน: ก่อนจ่ายเท่านั้น (D-121) · ฟรีแลนซ์ = ยกเลิกการจ้าง · ออเดอร์ร้านนักศึกษา/รอบสั่งรวมเปลี่ยนไม่ได้
create or replace function public.replace_runner(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'เปลี่ยนคนรับงานได้เฉพาะงานของคุณ'; end if;
  if t.kind = 'freelance' then
    if t.status <> 'awaiting_payment' then
      raise exception 'จ่ายเงินแล้ว — ทักแชทให้ฟรีแลนซ์กดยกเลิกงาน ระบบคืนเงินส่วนที่ยังไม่โอน';
    end if;
    perform cancel_task(p_actor, t.id);
    return;
  end if;
  if t.round_id is not null or exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null) then
    raise exception 'ออเดอร์ร้าน/รอบสั่งรวมเปลี่ยนคนรับงานไม่ได้ — ยกเลิกแล้วสั่งใหม่';
  end if;
  if t.ant_id is null or t.status <> 'awaiting_payment' then
    raise exception 'จ่ายเงินแล้วเปลี่ยนคนรับงานเองไม่ได้ — ทักแชทให้คนรับงานกดยกเลิกให้ ระบบคืนเงินเต็มจำนวน';
  end if;
  perform _runner_left(t.id, 'requester', 'replaced', null);
end $$;

-- ฟรีแลนซ์ถอนตัว = ยกเลิกงาน คืนเงินส่วนที่ยังไม่โอน (ไม่กลับขึ้นบอร์ดงานในมอ)
select pg_temp.patch('public.withdraw_job(uuid,text,text,text)',
  $o$  if char_length(coalesce(p_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
$o$,
  $n$  if char_length(coalesce(p_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
  if t.kind = 'freelance' then
    perform runner_cancel_job(p_actor, t.id, coalesce(v_note, 'ฟรีแลนซ์ถอนตัว'));
    return;
  end if;
$n$);
-- คืนสต็อกย้ายไปทำใน trigger tasks_restock (ไม่คืนซ้ำ)
select pg_temp.patch('public.withdraw_job(uuid,text,text,text)',
  $o$    -- คืนสต็อกของที่สั่ง
    update menu_items mi set stock = mi.stock + n.qty
    from (select menu_item_id, sum(qty)::integer as qty from task_items
          where task_id = t.id and menu_item_id is not null group by 1) n
    where mi.id = n.menu_item_id and mi.store_id = s.id and mi.stock is not null;
$o$,
  $n$    -- สต็อกคืนอัตโนมัติใน trigger tasks_restock
$n$);
select pg_temp.patch('public.demo_runner_withdraw(uuid,text)',
  $o$  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');$o$,
  $n$  if t.kind = 'freelance' then
    perform runner_cancel_job(t.ant_id, t.id, 'จำลองเหตุฉุกเฉิน');
    return;
  end if;
  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');$n$);

/* ================================================================== */
/* B-10 · โพสต์งานที่ยกเลิกใหม่ = เริ่มใหม่หมด (ห้องแชทใหม่ ไม่มีใบเสร็จ/คูปองเก่า) */
/* ================================================================== */
select pg_temp.patch('public.repost_task(uuid,text)',
  $o$  if t.status not in ('expired', 'cancelled') then raise exception 'ฝากซ้ำได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว'; end if;
$o$,
  $n$  if t.status not in ('expired', 'cancelled') then raise exception 'ฝากซ้ำได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว'; end if;
  if t.kind = 'freelance' or t.request_id is not null or t.round_id is not null
     or exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null) then
    raise exception 'งานแบบนี้ฝากซ้ำไม่ได้ — สร้างใหม่จากหน้าบริการ/ร้านค้า';
  end if;
$n$);
select pg_temp.patch('public.repost_task(uuid,text)',
  $o$  update tasks set status = 'open', ant_id = null, closed_reason = null, updated_at = now(),
    expires_at = now() + make_interval(mins => v_wait)
  where id = t.id;$o$,
  $n$  update tasks set status = 'open', ant_id = null, closed_reason = null, updated_at = now(),
    expires_at = now() + make_interval(mins => v_wait),
    thread_id = null, receipt = null, handoff_photo = null, handoff = null, auto_release_at = null, auto_released = false,
    ready_at = null, paid_with = null, coupon_id = null, coupon_label = null, coupon_amount = 0,
    items_total = coalesce((t.receipt->>'budget')::integer, t.items_total)
  where id = t.id;$n$);

/* ================================================================== */
/* B-125 · ยกเลิกงานฟรีแลนซ์จากโพสต์หาฟรีแลนซ์ → เปิดโพสต์กลับ คืนข้อเสนออื่น */
/* ================================================================== */
create or replace function public._job_post_reopen_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare j job_posts;
begin
  if new.kind = 'freelance' and new.status = 'cancelled' and old.status <> 'cancelled' then
    select * into j from job_posts where task_id = new.id and status = 'hired' for update;
    if found then
      update job_posts set status = 'open', task_id = null where id = j.id;
      update proposals set status = 'active' where job_id = j.id and status = 'closed';
      update proposals set status = case when old.status = 'awaiting_payment' then 'active' else 'closed' end
        where job_id = j.id and status = 'accepted';
      perform _notify(j.requester_id, 'โพสต์หาฟรีแลนซ์เปิดรับอีกครั้ง',
        '“' || j.title || '” · เลือกข้อเสนออื่นได้เลย', '/freelance/jobs/' || j.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists tasks_job_post_reopen on public.tasks;
create trigger tasks_job_post_reopen after update of status on public.tasks
  for each row execute function public._job_post_reopen_trg();

/* ================================================================== */
/* B-41 B-48 · โอนเงิน: บอกให้ถูกว่าใครเป็นคนโอน · ตลาดจ่ายค่าของให้ผู้ขาย    */
/* ================================================================== */
drop function if exists public._release_funds(text);
create or replace function public._release_funds(p_task text, p_by text default 'requester')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_amount int; v_seller uuid; v_item int := 0; v_who text;
begin
  select * into t from tasks where id = p_task;
  v_amount := t.total;
  if t.kind = 'freelance' then
    select coalesce(min(amount), t.total) into v_amount from wallet_entries
    where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
  elsif t.kind = 'market' and t.listing_id is not null then
    -- ตลาด: ค่าของเป็นของผู้ขาย ค่าหิ้วเป็นของคนรับงาน
    select seller_id into v_seller from listings where id = t.listing_id;
    if v_seller is not null and v_seller is distinct from t.ant_id then
      v_item := t.items_total;
      v_amount := t.fee;
    end if;
  end if;
  update tasks set status = 'released', expires_at = null, updated_at = now() where id = t.id;
  perform _event(t.id, 'released');
  update profiles set requests_done = requests_done + 1 where id = t.requester_id;
  update profiles set ant_jobs_done = ant_jobs_done + 1 where id = t.ant_id;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · โอนเข้ากระเป๋าแล้ว', v_amount, 'release')
  on conflict (task_id, user_id) where milestone is null do update
    set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
  if v_item > 0 then
    insert into wallet_entries (user_id, task_id, label, amount, kind)
    values (v_seller, t.id, t.title || ' · ขายได้ โอนเข้ากระเป๋าแล้ว', v_item, 'release')
    on conflict (task_id, user_id) where milestone is null do update
      set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
    perform _notify(v_seller, 'ขายได้แล้ว', '"' || t.title || '" · ' || _baht(v_item) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
  end if;

  if p_by = 'auto' then
    return;  -- _sweep_expired ส่งข้อความ/แจ้งเตือนเรื่องโอนอัตโนมัติเอง
  end if;
  if p_by = 'admin' then
    perform _notify(t.ant_id, 'แอดมินตัดสินแล้ว', '"' || t.title || '" · ' || _baht(v_amount) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
    return;  -- resolve_dispute ส่งข้อความผลการตัดสินในแชทเอง
  end if;
  v_who := case when t.kind = 'freelance' then 'ผู้จ้าง' else 'คนฝาก' end;
  if t.kind = 'freelance' then
    perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
      'ผู้จ้างอนุมัติงาน "' || t.title || '" · ' || _baht(v_amount) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      'ผู้จ้างกด “อนุมัติงาน” · ระบบโอน ' || _baht(v_amount) || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
  else
    perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
      v_who || 'กดได้รับของ "' || t.title || '" · ' || _baht(v_amount) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      v_who || 'กด “ได้รับของแล้ว” · ระบบโอน ' || _baht(v_amount) || ' ให้' || _user_name(t.ant_id)
      || case when v_item > 0 then ' และค่าของ ' || _baht(v_item) || ' ให้ผู้ขาย' else '' end || 'แล้ว (DEMO)');
  end if;
end $$;
revoke all on function public._release_funds(text, text) from public, anon, authenticated;
grant execute on function public._release_funds(text, text) to service_role;

select pg_temp.patch('public._sweep_expired()',
  $o$    perform _system_message(r.thread_id, 'คนฝากไม่ได้ตอบภายใน 12 ชม. · ระบบโอนเงินให้อัตโนมัติ');
    perform _release_funds(r.id);$o$,
  $n$    perform _system_message(r.thread_id, 'อีกฝ่ายไม่ได้ยืนยันหรือแจ้งปัญหาภายในเวลาที่กำหนด · ระบบโอนเงินให้อัตโนมัติ (DEMO)');
    perform _release_funds(r.id, 'auto');$n$);
-- B-33: งานตัวอย่างใน seed (t-1234) ไม่โดนกฎไม่จ่ายใน 15 นาที — ตัวอย่าง "รอจ่าย" ไม่หายระหว่างพรีเซนต์
select pg_temp.patch('public._sweep_expired()',
  $o$      and t.request_id is null and t.listing_id is null
$o$,
  $n$      and t.request_id is null and t.listing_id is null and t.id !~ '^t-\d{4}$'
$n$);

-- ตัดสินข้อพิพาท: แบ่งเงินงานตลาดหักจากค่าของ (ผู้ขาย) ก่อน · แจ้งผลทั้งสองฝ่ายทุกแบบ · นับงานสำเร็จเหมือนโอนปกติ
create or replace function public.resolve_dispute(p_actor uuid, p_task text, p_resolution text, p_refund integer default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_hold integer;
  v_runner integer;
  v_seller uuid;
  v_seller_amt integer := 0;
  v_back integer;
  v_why text;
begin
  perform _require(p_actor, 'admin');
  t := _lock_task(p_task);
  if p_resolution not in ('refund_user', 'release_ant', 'split') then raise exception 'ผลการตัดสินไม่ถูกต้อง'; end if;
  if t.status <> 'disputed' or not exists (select 1 from disputes where task_id = t.id and resolution is null) then
    raise exception 'งานนี้ไม่มีข้อพิพาทที่รอตัดสิน';
  end if;
  if char_length(coalesce(v_note, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  v_why := coalesce(' · เหตุผล: ' || v_note, '');

  if p_resolution = 'split' then
    select amount into v_hold from wallet_entries
      where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    if v_hold is null or v_hold < 2 then raise exception 'งานนี้แบ่งเงินไม่ได้ · เลือกคืนเต็มหรือโอนเต็มแทน'; end if;
    if p_refund is null or p_refund < 1 or p_refund >= v_hold then
      raise exception 'ยอดคืนต้องอยู่ระหว่าง ฿1 ถึง ฿%', v_hold - 1;
    end if;
    v_runner := v_hold - p_refund;
    if t.kind = 'market' and t.listing_id is not null then
      select seller_id into v_seller from listings where id = t.listing_id;
      if v_seller is not null and v_seller is distinct from t.ant_id then
        -- หักยอดคืนจากค่าของก่อน คนรับงานยังได้ค่าหิ้ว เว้นแต่ยอดคืนเกินค่าของ
        v_seller_amt := greatest(t.items_total - p_refund, 0);
        v_runner := greatest(t.fee - greatest(p_refund - t.items_total, 0), 0);
      end if;
    end if;
    update disputes set resolution = 'split', refund_amount = p_refund, resolution_note = v_note,
      resolved_at = now(), resolved_by = p_actor where task_id = t.id;
    v_back := least(p_refund, greatest(v_hold - coalesce(t.coupon_amount, 0), 0));
    if t.paid_with = 'credit' and v_back > 0 then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนเงินบางส่วน “' || t.title || '” (DEMO)', v_back, t.id);
    end if;
    update wallet_entries set kind = 'release', amount = v_runner, at = now(),
      label = t.title || ' · แอดมินตัดสินแบ่งเงิน · โอนเข้ากระเป๋าแล้ว'
      where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    if v_seller_amt > 0 then
      insert into wallet_entries (user_id, task_id, label, amount, kind)
      values (v_seller, t.id, t.title || ' · แอดมินตัดสินแบ่งเงิน · ค่าของโอนเข้ากระเป๋าแล้ว', v_seller_amt, 'release')
      on conflict (task_id, user_id) where milestone is null do update
        set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
      perform _notify(v_seller, 'แอดมินตัดสินแล้ว',
        '"' || t.title || '" · ค่าของ ' || _baht(v_seller_amt) || ' เข้ากระเป๋า · คืนผู้ซื้อ ' || _baht(p_refund) || ' (DEMO)', '/ant/wallet');
    end if;
    update tasks set status = 'released', expires_at = null, updated_at = now(),
      closed_reason = 'แอดมินตัดสินแบ่งเงิน: คืนคนฝาก ' || _baht(p_refund)
        || case when v_seller_amt > 0 then ' · ผู้ขาย ' || _baht(v_seller_amt) else '' end
        || ' · คนรับงาน ' || _baht(v_runner) || ' (DEMO)'
      where id = t.id;
    perform _event(t.id, 'released');
    update profiles set requests_done = requests_done + 1 where id = t.requester_id;
    update profiles set ant_jobs_done = ant_jobs_done + 1 where id = t.ant_id;
    perform _notify(t.requester_id, 'แอดมินตัดสินแล้ว',
      '"' || t.title || '" · คืนเงินให้คุณ ' || _baht(p_refund)
        || case when t.paid_with = 'credit' then ' เข้ากระเป๋า Waddle' else ' ไปยังช่องทางที่จ่าย' end || ' (DEMO)', '/tasks/' || t.id);
    perform _notify(t.ant_id, 'แอดมินตัดสินแล้ว',
      '"' || t.title || '" · ' || _baht(v_runner) || ' เข้ากระเป๋า · คืนคนฝาก ' || _baht(p_refund) || ' (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      'แอดมินตัดสิน: คืนคนฝาก ' || _baht(p_refund)
      || case when v_seller_amt > 0 then ' · โอนค่าของให้ผู้ขาย ' || _baht(v_seller_amt) else '' end
      || ' · โอนให้คนรับงาน ' || _baht(v_runner) || ' (DEMO)' || v_why);
    return;
  end if;

  update disputes set resolution = p_resolution, resolution_note = v_note, resolved_at = now(), resolved_by = p_actor
    where task_id = t.id;
  if p_resolution = 'release_ant' then
    perform _release_funds(t.id, 'admin');
    perform _notify(t.requester_id, 'แอดมินตัดสินแล้ว', '"' || t.title || '" · โอนเงินให้คนรับงาน (DEMO)', '/tasks/' || t.id);
  else
    update tasks set status = 'cancelled', updated_at = now(), closed_reason = 'แอดมินตัดสินคืนเงินคนฝาก (DEMO)' where id = t.id;
    perform _event(t.id, 'cancelled');
    perform _refund_holds(t.id);
    perform _notify(t.ant_id, 'แอดมินตัดสินแล้ว', '"' || t.title || '" · คืนเงินให้คนฝาก (DEMO)', '/ant/jobs/' || t.id);
  end if;
  perform _system_message(t.thread_id, case when p_resolution = 'release_ant'
    then 'แอดมินตัดสิน: โอนเงินให้คนรับงาน (DEMO)' else 'แอดมินตัดสิน: คืนเงินคนฝาก (DEMO)' end || v_why);
end $$;

/* ================================================================== */
/* B-95 · ตลาด: เพดานราคา ฿5,000 ทุกที่ · ผู้ขายกด "ขายแล้ว" = ยกเลิกออเดอร์อื่นที่ค้าง */
/* ================================================================== */
select pg_temp.patch('public.create_listing(uuid,text,integer,text,text,text,text)',
  $o$if p_price is null or p_price not between 5 and 50000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–50,000'; end if;$o$,
  $n$if p_price is null or p_price not between 5 and 5000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–5,000'; end if;$n$);
select pg_temp.patch('public.update_listing(uuid,text,text,integer,text)',
  $o$if p_price is null or p_price not between 1 and 100000 then raise exception 'ราคา ฿1–100,000'; end if;$o$,
  $n$if p_price is null or p_price not between 5 and 5000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–5,000'; end if;$n$);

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
  update listings set status = p_status, sold_count = sold_count + case when p_status = 'sold' and l.status <> 'sold' then 1 else 0 end where id = l.id;
  if p_status = 'sold' then
    -- ของชิ้นเดียว: ออเดอร์ที่ยังไม่มีคนไปรับของ ยกเลิกทั้งหมด จ่ายแล้วคืนเงิน
    for r in select * from tasks where kind = 'market' and listing_id = l.id and status in ('open', 'awaiting_payment', 'paid') for update loop
      update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
        closed_reason = 'ผู้ขายขายของชิ้นนี้ไปแล้ว' || case when r.status = 'paid' then ' · คืนเงินเต็มจำนวนแล้ว' else '' end
      where id = r.id;
      perform _event(r.id, 'cancelled');
      if r.status = 'paid' then perform _refund_holds(r.id); end if;
      perform _system_message(r.thread_id, 'ผู้ขายขายของชิ้นนี้ไปแล้ว · ออเดอร์นี้ถูกยกเลิก' || case when r.status = 'paid' then ' และคืนเงินแล้ว' else '' end);
      perform _notify(r.requester_id, 'ของขายไปแล้ว', '"' || r.title || '" ถูกยกเลิก' || case when r.status = 'paid' then ' · คืนเงินแล้ว' else '' end, '/tasks/' || r.id);
      if r.ant_id is not null then
        perform _notify(r.ant_id, 'ออเดอร์ถูกยกเลิก', '"' || r.title || '" — ผู้ขายขายของไปแล้ว ไม่ต้องไปรับ', '/ant/jobs');
      end if;
    end loop;
  end if;
end $$;

/* ================================================================== */
/* B-84 B-101 · ข้อมูลในงานที่คนอื่นไม่ควรเห็น                               */
/* เหตุผลถอนตัว → แอดมินเท่านั้น · ชื่อหน้ากล่อง/เลขพัสดุ/รูป/ลิงก์ไฟล์ → คนฝาก + คนรับงานหลังจ่าย + แอดมิน */
/* ================================================================== */
do $mig$
declare v text := pg_get_viewdef('public.task_view'::regclass, true);
begin
  if position('''labelName''' in v) = 0 then
    if position('''note'', c.note' in v) = 0 or position('    t.parcel,' in v) = 0 or position('    t.print,' in v) = 0 then
      raise exception 'task_view: ไม่พบจุดที่จะแก้';
    end if;
    v := replace(v, '''note'', c.note', '''note'', case when public.is_admin(auth.uid()) then c.note else null end');
    v := replace(v, '    t.parcel,', $p$    case when auth.uid() = t.requester_id or public.is_admin(auth.uid())
            or (auth.uid() = t.ant_id and t.status in ('paid', 'in_progress', 'delivered', 'released', 'disputed'))
         then t.parcel else t.parcel - 'labelName' - 'tracking' - 'photo' end as parcel,$p$);
    v := replace(v, '    t.print,', $p$    case when auth.uid() = t.requester_id or public.is_admin(auth.uid())
            or (auth.uid() = t.ant_id and t.status in ('paid', 'in_progress', 'delivered', 'released', 'disputed'))
         then t.print else t.print - 'fileLink' end as print,$p$);
    execute 'create or replace view public.task_view with (security_invoker = true) as ' || v;
  end if;
end $mig$;

/* ================================================================== */
/* B-105 · หัวใจที่ของมือสองในตลาด (ฐานจริงเช็กแค่เมนูร้าน)                */
/* ================================================================== */
select pg_temp.patch('public.toggle_favorite(uuid,text,text)',
  $o$if not exists (select 1 from menu_items where id = p_id) then raise exception 'ไม่พบเมนูนี้'; end if;$o$,
  $n$if not exists (select 1 from menu_items where id = p_id) and not exists (select 1 from listings where id = p_id) then
      raise exception 'ไม่พบสินค้านี้';
    end if;$n$);

/* ================================================================== */
/* B-118 B-120 · บัญชีใหม่: คนนอกขึ้น "บุคคลทั่วไป" · อีเมล มจธ. ไม่ใช้ชื่อจากอีเมลเป็นชื่อที่แสดง */
/* ================================================================== */
create or replace function public._handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_provider text := coalesce(new.raw_app_meta_data->>'provider', 'email');
  v_kmutt boolean := _is_kmutt_email(new.email);
  v_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    -- อีเมล มจธ. เป็น "ชื่อ.นามสกุล" → ไม่เอามาเป็นชื่อที่แสดง (หน้าเริ่มใช้งานให้ตั้งชื่อเล่น)
    case when v_kmutt then null else nullif(split_part(coalesce(new.email, ''), '@', 1), '') end,
    'ผู้ใช้ใหม่');
  v_tones text[] := array['orange','sky','grass','sun','red'];
begin
  insert into profiles (id, name, tone, faculty)
  values (new.id, left(v_name, 40), v_tones[1 + floor(random() * 5)::int], case when v_kmutt then '' else 'บุคคลทั่วไป' end)
  on conflict (id) do nothing;

  insert into accounts (user_id, type, email, email_verified, phone, linked_google, linked_facebook)
  values (
    new.id,
    case when v_kmutt then 'kmutt' else 'external' end,
    new.email,
    v_kmutt and new.email_confirmed_at is not null,
    new.phone,
    v_provider = 'google',
    v_provider = 'facebook')
  on conflict (user_id) do nothing;

  insert into user_prefs (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;
-- บัญชีคนนอกที่สมัครไปแล้วแต่คณะว่าง → "บุคคลทั่วไป"
update public.profiles p set faculty = 'บุคคลทั่วไป'
from public.accounts a where a.user_id = p.id and a.type = 'external' and coalesce(p.faculty, '') = '';

/* ================================================================== */
/* B-68 · ผู้ใช้ใส่เบอร์โทรเองได้ (ยังไม่ยืนยันทาง SMS) · แสดงกับอีกฝ่ายหลังจ่ายเงิน */
/* ================================================================== */
create or replace function public.set_my_phone(p_actor uuid, p_phone text)
returns text language plpgsql security definer set search_path = public as $$
declare v text := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
begin
  perform _require(p_actor);
  if v <> '' and v !~ '^0[689][0-9]{8}$' then raise exception 'เบอร์มือถือ 10 หลัก ขึ้นต้นด้วย 06 08 หรือ 09'; end if;
  update accounts set phone = nullif(v, ''), updated_at = now() where user_id = p_actor;
  -- งานที่ยังไม่จบใช้เบอร์ใหม่ด้วย
  update task_private tp set contact_phone = coalesce(nullif(v, ''), '')
  from tasks t where t.id = tp.task_id and t.requester_id = p_actor and t.status in ('open', 'awaiting_payment', 'paid', 'in_progress', 'delivered');
  return nullif(v, '');
end $$;
revoke all on function public.set_my_phone(uuid, text) from public, anon, authenticated;
grant execute on function public.set_my_phone(uuid, text) to service_role;

/* ================================================================== */
/* B-52 · รูปหลักฐานตอนแจ้งปัญหา เก็บใน bucket ส่วนตัว ให้แอดมินเห็น          */
/* ================================================================== */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('evidence', 'evidence', false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists waddle_evidence_insert on storage.objects;
drop policy if exists waddle_evidence_select on storage.objects;
-- path: <taskId>/<file> · อัปได้เฉพาะคนในงานตอนยังโอนเงินไม่เสร็จ · เห็นได้เฉพาะคนในงานและแอดมิน
create policy waddle_evidence_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'evidence' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and (t.requester_id = (select auth.uid()) or t.ant_id = (select auth.uid()))
      and t.status in ('paid', 'in_progress', 'delivered', 'disputed')));
create policy waddle_evidence_select on storage.objects for select to authenticated
  using (bucket_id = 'evidence' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and (t.requester_id = (select auth.uid()) or t.ant_id = (select auth.uid()) or public.is_admin((select auth.uid())))));

alter table public.disputes add column if not exists photos text[] not null default '{}';
alter table public.disputes drop constraint if exists disputes_photos_max;
alter table public.disputes add constraint disputes_photos_max check (cardinality(photos) <= 4);

drop function if exists public.open_dispute(uuid, text, text, text);
create or replace function public.open_dispute(p_actor uuid, p_task text, p_reason text, p_detail text, p_photos text[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_admin uuid; v_photos text[];
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'เปิดข้อพิพาทได้เฉพาะคนในงานนี้';
  end if;
  if t.status not in ('paid','in_progress','delivered') then
    raise exception 'เปิดข้อพิพาทได้หลังจ่ายเงินและก่อนโอนเงินให้คนรับงาน';
  end if;
  if p_reason is null or p_reason not in ('not_received','wrong_item','damaged','behavior','other') then
    raise exception 'เลือกเหตุผล';
  end if;
  if char_length(coalesce(p_detail, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  -- รับเฉพาะไฟล์ในโฟลเดอร์ของงานนี้ใน bucket evidence (สูงสุด 4 รูป)
  select coalesce(array_agg(x), '{}') into v_photos
  from unnest(coalesce(p_photos, '{}')) x where x like t.id || '/%' and x !~ '\.\.';
  if cardinality(v_photos) > 4 then raise exception 'แนบรูปได้สูงสุด 4 รูป'; end if;
  insert into disputes (task_id, reason, detail, opened_by, photos)
  values (t.id, p_reason, trim(coalesce(p_detail, '')), p_actor, v_photos)
  on conflict (task_id) do update set reason = excluded.reason, detail = excluded.detail, photos = excluded.photos,
    opened_by = excluded.opened_by, opened_at = now(), resolution = null, resolved_at = null, resolved_by = null;
  perform _set_status(t.id, 'disputed');
  perform _system_message(t.thread_id, 'เปิดข้อพิพาทแล้ว แอดมินจะตรวจสอบ เงินยังพักกลาง');
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีข้อพิพาทใหม่', t.title, '/admin/disputes/' || t.id, 'system');
  end loop;
end $$;
revoke all on function public.open_dispute(uuid, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.open_dispute(uuid, text, text, text, text[]) to service_role;

do $mig$
declare v text := pg_get_viewdef('public.task_view'::regclass, true);
begin
  if position('''photos'', d.photos' in v) = 0 then
    if position('''note'', d.resolution_note' in v) = 0 then raise exception 'task_view: ไม่พบ dispute'; end if;
    v := replace(v, '''note'', d.resolution_note', '''note'', d.resolution_note, ''photos'', d.photos');
    execute 'create or replace view public.task_view with (security_invoker = true) as ' || v;
  end if;
end $mig$;

/* ================================================================== */
/* B-57 · เมนู "อื่น ๆ (เขียนเอง)" จ่ายตามจริง → ต้องส่งใบเสร็จ คืนส่วนต่าง    */
/* ================================================================== */
create or replace function public._needs_receipt(t tasks)
returns boolean language sql stable security definer set search_path = public as $$
  select t.receipt is null and t.items_total > 0 and t.listing_id is null
     and not exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null)
     and (t.kind in ('custom', 'parcel', 'gift')
          or (t.kind = 'food' and exists (select 1 from task_items i where i.task_id = t.id and i.name like 'เมนูอื่น ๆ%')))
$$;

/* ================================================================== */
/* B-76 · บล็อกกันในแชทกลุ่ม (กิจกรรม/ออเดอร์ตลาด) ไม่ทำให้ทั้งกลุ่มพิมพ์ไม่ได้   */
/* ================================================================== */
create or replace function public._thread_blocked(p_actor uuid, p_thread text)
returns boolean language sql stable security definer set search_path = public as $$
  select not coalesce((select is_group from chat_threads where id = p_thread), false)
     and exists (select 1 from thread_members m
       where m.thread_id = p_thread and m.user_id <> p_actor and is_blocked_between(p_actor, m.user_id))
$$;

/* ================================================================== */
/* B-102 · SOS / รายงาน: เก็บ id คนกดจริง แจ้งเตือนแอดมินเป็นภาษาไทย          */
/* ================================================================== */
create or replace function public.create_report(p_actor uuid, p_target_type text, p_target_id text, p_reason text, p_detail text)
returns text language plpgsql security definer set search_path = public as $$
declare v_id text; v_admin uuid; v_target text := trim(coalesce(p_target_id, '')); v_sos boolean;
begin
  perform _require(p_actor);
  if p_target_type is null or p_target_type not in ('task','user','listing','message','lostfound') then
    raise exception 'สิ่งที่รายงานไม่ถูกต้อง';
  end if;
  if p_target_type = 'user' and v_target = 'self' then v_target := p_actor::text; end if;
  if v_target = '' then raise exception 'สิ่งที่รายงานไม่ถูกต้อง'; end if;
  if p_reason is null or p_reason not in ('unsafe','prohibited_item','academic_dishonesty','harassment','scam','other') then
    raise exception 'เลือกเหตุผล';
  end if;
  if char_length(coalesce(p_detail, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  insert into reports (reporter_id, target_type, target_id, reason, detail)
  values (p_actor, p_target_type, v_target, p_reason, trim(coalesce(p_detail, '')))
  returning id into v_id;
  v_sos := p_reason = 'unsafe' and coalesce(p_detail, '') like '%SOS%';
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin,
      case when v_sos then 'SOS ด่วน · ' || _user_name(p_actor) else 'มีรายงานใหม่' end,
      case p_reason when 'unsafe' then 'ไม่ปลอดภัย' when 'prohibited_item' then 'สินค้าต้องห้าม' when 'academic_dishonesty' then 'ทุจริตการศึกษา'
        when 'harassment' then 'คุกคาม' when 'scam' then 'หลอกลวง' else 'อื่น ๆ' end
      || ' · ' || case p_target_type when 'task' then 'งาน' when 'user' then 'ผู้ใช้' when 'listing' then 'ประกาศ'
        when 'message' then 'ข้อความ' else 'ของหาย' end,
      '/admin/reports', 'system');
  end loop;
  return v_id;
end $$;

/* ================================================================== */
/* B-107 · แอดมินจัดการเนื้อหาที่ถูกรายงาน: ซ่อน/ลบ + ระงับบัญชี             */
/* ================================================================== */
alter table public.profiles add column if not exists suspended_at timestamptz;
alter table public.profiles add column if not exists suspended_reason text;

-- บัญชีที่ถูกระงับทำอะไรต่อไม่ได้ (ทุกคำสั่งเรียก _require ก่อน)
select pg_temp.patch('public._require(uuid,text)',
  $o$    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;$o$,
  $n$    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if exists (select 1 from profiles where id = p_actor and suspended_at is not null) then
    raise exception 'บัญชีนี้ถูกระงับโดยแอดมิน — ติดต่อทีม Waddle';
  end if;$n$);

create or replace function public.admin_remove_content(p_actor uuid, p_type text, p_id text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_owner uuid; v_title text; v_why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform _require(p_actor, 'admin');
  if char_length(coalesce(v_why, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  if p_type = 'listing' then
    select seller_id, title into v_owner, v_title from listings where id = p_id;
    if not found then raise exception 'ไม่พบประกาศนี้'; end if;
    if exists (select 1 from tasks where listing_id = p_id and status not in ('released', 'cancelled', 'expired')) then
      raise exception 'ประกาศนี้มีออเดอร์ค้างอยู่ — ตัดสิน/ยกเลิกออเดอร์ก่อน';
    end if;
    delete from listings where id = p_id;
  elsif p_type = 'gig' then
    select owner_id, title into v_owner, v_title from gigs where id = p_id;
    if not found then raise exception 'ไม่พบบริการนี้'; end if;
    delete from gigs where id = p_id;
  elsif p_type = 'job_post' then
    select requester_id, title into v_owner, v_title from job_posts where id = p_id;
    if not found then raise exception 'ไม่พบโพสต์นี้'; end if;
    if exists (select 1 from job_posts where id = p_id and status = 'hired') then raise exception 'โพสต์นี้จ้างแล้ว — จัดการที่งานแทน'; end if;
    delete from job_posts where id = p_id;
  elsif p_type = 'lostfound' then
    select poster_id, title into v_owner, v_title from lost_found where id = p_id;
    if not found then raise exception 'ไม่พบประกาศนี้'; end if;
    delete from lost_found where id = p_id;
  elsif p_type = 'activity' then
    select host_id, title into v_owner, v_title from activities where id = p_id;
    if not found then raise exception 'ไม่พบกิจกรรมนี้'; end if;
    delete from activities where id = p_id;
  else
    raise exception 'ประเภทไม่ถูกต้อง';
  end if;
  update reports set status = 'closed' where target_id = p_id and status <> 'closed';
  if v_owner is not null then
    perform _notify(v_owner, 'แอดมินนำเนื้อหาของคุณออก', '"' || coalesce(v_title, '') || '"' || coalesce(' · เหตุผล: ' || v_why, ''), '/safety', 'system');
  end if;
end $$;
revoke all on function public.admin_remove_content(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.admin_remove_content(uuid, text, text, text) to service_role;

create or replace function public.admin_set_suspended(p_actor uuid, p_user uuid, p_suspended boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_why text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform _require(p_actor, 'admin');
  if p_user = p_actor then raise exception 'ระงับบัญชีตัวเองไม่ได้'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if exists (select 1 from profiles where id = p_user and is_admin) then raise exception 'ระงับบัญชีแอดมินไม่ได้'; end if;
  if char_length(coalesce(v_why, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  update profiles set suspended_at = case when p_suspended then now() end,
    suspended_reason = case when p_suspended then v_why end
  where id = p_user;
  if p_suspended then
    -- งานที่ยังเปิดรับอยู่ของคนนี้ ปิดลง (งานที่มีเงินพักกลางให้แอดมินตัดสินต่อเป็นรายงาน)
    update tasks set status = 'cancelled', expires_at = null, updated_at = now(), closed_reason = 'บัญชีผู้ฝากถูกระงับ'
    where requester_id = p_user and status = 'open';
    update listings set status = 'sold' where seller_id = p_user and status = 'available';
  end if;
  perform _notify(p_user, case when p_suspended then 'บัญชีถูกระงับ' else 'ยกเลิกการระงับบัญชีแล้ว' end,
    coalesce('เหตุผล: ' || v_why, case when p_suspended then 'ติดต่อทีม Waddle' else 'ใช้งานได้ตามปกติ' end), '/safety', 'system');
end $$;
revoke all on function public.admin_set_suspended(uuid, uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.admin_set_suspended(uuid, uuid, boolean, text) to service_role;

/* ================================================================== */
/* B-44 · ระบบเสนอค่าหิ้วไม่มีหน้าจอแล้ว → งานที่ยังเปิดให้เสนอราคาใช้ค่าหิ้วที่แนะนำ */
/* ================================================================== */
create or replace function public._no_open_price_trg()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.open_price and new.status = 'open' and new.kind <> 'freelance' then
    new.open_price := false;
    new.was_open_price := true;
    new.fee := greatest(coalesce(nullif(new.suggested_fee, 0), 20), 10);
  end if;
  return new;
end $$;
drop trigger if exists tasks_no_open_price on public.tasks;
create trigger tasks_no_open_price before insert or update on public.tasks
  for each row execute function public._no_open_price_trg();
update public.tasks set open_price = open_price where open_price and status = 'open';

/* ================================================================== */
/* B-21 · ชื่อจุดรับ/ส่งยาวไม่จำกัด                                        */
/* ================================================================== */
select pg_temp.patch('public.create_task(uuid,text,text,jsonb,jsonb,jsonb,integer,text,integer,text,jsonb,jsonb,jsonb,jsonb,integer,text,jsonb)',
  $o$  if coalesce(trim(p_pickup->>'label'), '') = '' or coalesce(trim(p_dropoff->>'label'), '') = '' then raise exception 'ระบุจุดรับและจุดส่ง'; end if;$o$,
  $n$  if coalesce(trim(p_pickup->>'label'), '') = '' or coalesce(trim(p_dropoff->>'label'), '') = '' then raise exception 'ระบุจุดรับและจุดส่ง'; end if;
  if char_length(trim(p_pickup->>'label')) > 120 or char_length(trim(p_dropoff->>'label')) > 120 then raise exception 'ชื่อจุดรับ/จุดส่งยาวเกิน 120 ตัวอักษร'; end if;$n$);
alter table public.tasks drop constraint if exists tasks_place_label_len;
alter table public.tasks add constraint tasks_place_label_len
  check (char_length(coalesce(pickup_label, '')) <= 120 and char_length(coalesce(dropoff_label, '')) <= 120) not valid;

/* ================================================================== */
/* B-33 B-40 · ข้อมูลตั้งต้นเดโม                                            */
/* รอบสั่งรวมตัวอย่างออกอีก 2–2.5 ชม. (ไม่หมดระหว่างพรีเซนต์) · เงินพักกลาง t-3001 = ยอดงาน ฿90 */
/* ================================================================== */
select pg_temp.patch('public.demo_reset()',
  $o$(now() + interval '1200 seconds'), 3, 'pp-lecture', 5),$o$,
  $n$(now() + interval '7200 seconds'), 3, 'pp-lecture', 5),$n$);
select pg_temp.patch('public.demo_reset()',
  $o$(now() + interval '2100 seconds'), 2, 'pp-library', 4);$o$,
  $n$(now() + interval '9000 seconds'), 2, 'pp-library', 4);$n$);
select pg_temp.patch('public.demo_reset()',
  $o$'ชาเย็นมดแดง · เงินที่ระบบถือไว้', 88, 'hold'$o$,
  $n$'ชาเย็นมดแดง · เงินที่ระบบถือไว้', 90, 'hold'$n$);
update public.order_rounds set depart_at = greatest(depart_at, now() + interval '2 hours') where id in ('r-1', 'r-2');
update public.wallet_entries set amount = 90 where id = 'w-1' and amount = 88;

/* ================================================================== */
/* สิทธิ์ฟังก์ชันใหม่                                                        */
/* ================================================================== */
revoke all on function public._task_restock_trg() from public, anon, authenticated;
revoke all on function public._job_post_reopen_trg() from public, anon, authenticated;
revoke all on function public._no_open_price_trg() from public, anon, authenticated;

/* ================================================================== */
/* B-28 · ผู้ช่วยร้าน (staff) เห็นออเดอร์ของร้านที่ตัวเองช่วยดูแล            */
/* ================================================================== */
alter policy task_visible on public.tasks using (
  requester_id = (select auth.uid())
  or ant_id = (select auth.uid())
  or status = 'open'
  or public.is_admin((select auth.uid()))
  or exists (select 1 from public.stores s where s.id = tasks.store_id
             and (s.owner_id = (select auth.uid()) or (select auth.uid()) = any (coalesce(s.staff_ids, '{}'))))
);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(text, text, text);
