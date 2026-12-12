-- Waddle · D-130 Task A: ตะกร้าของตลาด + นัดรับเอง/ให้คนหิ้ว + ร้านตั้งจุดนัดพบและวิธีส่ง (pickup · runner · both)
-- ยังไม่ได้ทดสอบกับฐานข้อมูลจริง (ทดสอบเฉพาะฝั่ง mock) — รันบนสำเนาฐานก่อนใช้จริง
-- หมายเหตุ: ชื่อไฟล์ขยับเป็น 000600 เพราะเลข 000200 ชนกับ 20261212000200_store_hours_fix.sql
--
-- 1) carts.fulfil ('runner' | 'pickup') · 2) stores.delivery รับค่า 'both'
-- 3) cart_set_fulfil / cart_add_listing · 4) checkout_cart รองรับ fulfil + ตะกร้าสินค้าจากตลาด (market task) · 5) update_shop แก้วิธีส่ง/จุดนัดพบได้

/* ---------------- 1) + 2) ตาราง ---------------- */
alter table public.carts add column if not exists fulfil text not null default 'runner';
alter table public.carts drop constraint if exists carts_fulfil_check;
alter table public.carts add constraint carts_fulfil_check check (fulfil in ('runner', 'pickup'));

-- ตะกร้าสินค้าจากตลาดไม่มีร้านจริง: store_id เป็น null · รายการเก็บ listingId/sellerId และรหัสร้านเสมือน "seller:<id>" ในแต่ละบรรทัด (jsonb)
alter table public.stores drop constraint if exists stores_delivery_check;
alter table public.stores add constraint stores_delivery_check check (delivery is null or delivery in ('pickup', 'runner', 'both'));

/* ---------------- 3) ตะกร้า ---------------- */
create or replace function public.cart_set_fulfil(p_actor uuid, p_mode text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if p_mode is null or p_mode not in ('runner', 'pickup') then raise exception 'เลือกวิธีรับของ'; end if;
  perform _cart_for_update(p_actor);
  -- นัดรับเอง = ไม่มีคนหิ้ว จึงไม่ใช้รอบสั่งรวม
  update carts set fulfil = p_mode, round_id = case when p_mode = 'pickup' then null else round_id end where user_id = p_actor;
end $$;

-- ใส่สินค้าจากตลาด (ประกาศของนักศึกษา) ลงตะกร้า · 1 ชิ้นต่อ 1 ประกาศ · ผสมกับตะกร้าอื่นต้องล้างก่อน (p_replace)
create or replace function public.cart_add_listing(p_actor uuid, p_listing text, p_replace boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c carts; l listings; v_line jsonb;
begin
  perform _require(p_actor);
  select * into l from listings where id = p_listing;
  if not found then raise exception 'ไม่พบสินค้านี้'; end if;
  if l.seller_id = p_actor then raise exception 'สั่งซื้อสินค้าของตัวเองไม่ได้'; end if;
  if l.status <> 'available' then raise exception 'สินค้านี้ติดจองหรือขายไปแล้ว'; end if;
  if is_blocked_between(p_actor, l.seller_id) then raise exception 'สั่งจากผู้ขายคนนี้ไม่ได้'; end if;
  c := _cart_for_update(p_actor);
  if exists (select 1 from jsonb_array_elements(c.lines) x where x->>'listingId' = l.id) then
    return jsonb_build_object('replacedStore', false, 'split', false);
  end if;
  if jsonb_array_length(c.lines) > 0 and not coalesce(p_replace, false) then
    return jsonb_build_object('replacedStore', false, 'split', true);
  end if;
  v_line := jsonb_build_object(
    'lineId', gen_id('cl'), 'itemId', l.id, 'listingId', l.id, 'sellerId', l.seller_id,
    'storeId', 'seller:' || l.seller_id, 'storeName', 'ร้านของ ' || _user_name(l.seller_id),
    'name', l.title, 'art', coalesce(l.art, 'snack'), 'basePrice', l.price, 'options', '[]'::jsonb, 'qty', 1, 'note', '');
  update carts set store_id = null, lines = jsonb_build_array(v_line), round_id = null, fulfil = 'pickup' where user_id = p_actor;
  return jsonb_build_object('replacedStore', jsonb_array_length(c.lines) > 0, 'split', false);
end $$;

/* ---------------- 4) สั่งซื้อ ---------------- */
-- ตะกร้าสินค้าจากตลาด → งาน market (สั่งจองล่วงหน้า)
--   นัดรับเอง: ผู้ขายเป็น ant_id ทันที สถานะ awaiting_payment ค่าหิ้ว 0 · ให้คนหิ้ว: ขึ้นบอร์ด (open) ค่าหิ้วตามที่ผู้ซื้อตั้ง (0 = ให้เสนอราคา)
create or replace function public._checkout_listing_cart(p_actor uuid, p_note text, p_fee integer)
returns text language plpgsql security definer set search_path = public as $$
declare
  c carts; l listings; v_pickup boolean; v_open boolean; v_fee integer := 0;
  v_seller_point pickup_points; v_point pickup_points; v_id text; v_thread text; v_place text;
begin
  c := _cart_for_update(p_actor);
  select * into l from listings where id = c.lines->0->>'listingId' for update;
  if not found then raise exception 'ประกาศนี้ถูกลบแล้ว — เอาออกจากตะกร้าก่อน'; end if;
  if l.seller_id = p_actor then raise exception 'สั่งซื้อสินค้าของตัวเองไม่ได้'; end if;
  if l.status <> 'available' then raise exception '“%” ติดจองหรือขายไปแล้ว — เอาออกจากตะกร้าก่อน', l.title; end if;
  if is_blocked_between(p_actor, l.seller_id) then raise exception 'สั่งจากผู้ขายคนนี้ไม่ได้'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;

  v_pickup := c.fulfil = 'pickup';
  select * into v_seller_point from pickup_points where id = l.pickup_point_id;
  select * into v_point from pickup_points where id = c.pickup_point_id;
  v_place := coalesce(v_seller_point.name, 'จุดนัดรับของผู้ขาย');
  v_open := not v_pickup and coalesce(p_fee, -1) = 0;
  if not v_pickup then
    if c.pickup_point_id is not distinct from l.pickup_point_id then
      raise exception 'เลือกจุดส่งที่ต่างจากจุดนัดรับของผู้ขาย หรือเปลี่ยนเป็น “นัดรับเอง”';
    end if;
    if not v_open then
      v_fee := coalesce(p_fee, 15);
      if v_fee not between 10 and 500 then raise exception 'ค่าหิ้วขั้นต่ำ ฿10'; end if;
    end if;
  end if;

  update listings set status = 'reserved' where id = l.id;  -- ติดจองทันที (D-050)
  insert into tasks (kind, title, status, requester_id, ant_id, listing_id, pickup_label, pickup_point_id, dropoff_label, dropoff_point_id,
                     fee, note, expires_at, open_price, suggested_fee)
  values ('market', left(l.title, 80), case when v_pickup then 'awaiting_payment' else 'open' end, p_actor,
          case when v_pickup then l.seller_id end, l.id, v_place, l.pickup_point_id,
          case when v_pickup then 'รับเองที่ ' || v_place else coalesce(v_point.name, 'จุดนัดรับ') end,
          case when v_pickup then l.pickup_point_id else v_point.id end,
          v_fee, nullif(trim(coalesce(p_note, '')), ''),
          case when v_pickup then null else now() + make_interval(mins => _wait_minutes('market')) end,
          v_open, case when v_open then 15 end)
  returning id into v_id;
  insert into task_items (task_id, position, name, qty, price) values (v_id, 1, left(l.title, 80), 1, l.price);
  update tasks set items_total = l.price where id = v_id;
  insert into task_private (task_id, contact_phone) values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''));
  perform _event(v_id, 'open');
  if v_pickup then
    perform _event(v_id, 'awaiting_payment');
    v_thread := _ensure_task_thread(v_id);
    perform _system_message(v_thread, _user_name(l.seller_id) || ' รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดเวลารับที่ ' || v_place || ' ในแชท');
    perform _notify(l.seller_id, 'มีคนสั่งจองสินค้าของคุณ', _user_name(p_actor) || ' สั่งจอง ' || l.title, '/ant/jobs/' || v_id);
  else
    perform _notify(p_actor, case when v_open then 'สั่งแล้ว รอคนเสนอราคา' else 'สั่งแล้ว รอคนหิ้วรับงาน' end,
      '"' || l.title || '" งานจะค้างไว้จนกว่าจะมีคนรับ หรือคุณยกเลิกเอง', '/tasks/' || v_id);
  end if;
  update carts set store_id = null, lines = '[]'::jsonb, round_id = null, fulfil = 'runner' where user_id = p_actor;
  return v_id;
end $$;

-- checkout_cart: (ก) ตะกร้าสินค้าจากตลาดไปทาง _checkout_listing_cart (ข) ร้านนักศึกษารับเอง/คนหิ้วตาม stores.delivery + carts.fulfil
-- แพตช์ตัวฟังก์ชันที่มีอยู่ (แบบเดียวกับ 20261210002600_frontend2.sql) — ข้อความที่หาไม่เจอ = ยกเลิกทั้ง migration
do $fulfil$
declare d text := replace(pg_get_functiondef('public.checkout_cart(uuid,text,integer,text)'::regprocedure), E'\r', '');
  parts text[][] := array[
    array[$o$  select * into s from stores where id = c.store_id;
  if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;$o$,
          $n$  if jsonb_array_length(c.lines) > 0 and (c.lines->0) ? 'listingId' then
    return _checkout_listing_cart(p_actor, p_note, p_fee);
  end if;
  select * into s from stores where id = c.store_id;
  if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;$n$],
    array[$o$  v_shop_pickup := s.owner_id is not null and s.delivery = 'pickup';$o$,
          $n$  v_shop_pickup := s.owner_id is not null and (s.delivery = 'pickup' or (s.delivery = 'both' and c.fulfil = 'pickup'));$n$],
    array[$o$  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
  return v_id;$o$,
          $n$  update carts set store_id = null, lines = '[]'::jsonb, round_id = null, fulfil = 'runner' where user_id = p_actor;
  return v_id;$n$]];
  i integer;
begin
  for i in 1 .. array_length(parts, 1) loop
    if position(replace(parts[i][1], E'\r', '') in d) = 0 then raise exception 'checkout_cart fulfil patch % not found', i; end if;
    d := replace(d, replace(parts[i][1], E'\r', ''), replace(parts[i][2], E'\r', ''));
  end loop;
  execute d;
end $fulfil$;

-- create_shop: รับค่า 'both' (ให้ลูกค้าเลือก) ด้วย
do $shop$
declare d text := replace(pg_get_functiondef('public.create_shop(uuid,text,text,text,text,text,boolean,boolean,text,text)'::regprocedure), E'\r', '');
  o text := $o$p_delivery not in ('pickup','runner')$o$;
  n text := $n$p_delivery not in ('pickup','runner','both')$n$;
begin
  if position(o in d) = 0 then raise exception 'create_shop patch not found'; end if;
  execute replace(d, o, n);
end $shop$;

/* ---------------- 5) แก้ร้าน: วิธีส่ง + จุดนัดพบ ---------------- */
-- p_patch: { isOpen?, tagline?, openHours?, preorder?, delivery? ('pickup'|'runner'|'both'), pickupPointId? }
create or replace function public.update_shop(p_actor uuid, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s stores; v_patch jsonb := coalesce(p_patch, '{}'::jsonb); v_delivery text; v_point pickup_points;
begin
  perform _require(p_actor);
  select * into s from stores where owner_id = p_actor for update;
  if not found then raise exception 'ยังไม่มีร้าน'; end if;
  if v_patch ? 'tagline' and char_length(coalesce(v_patch->>'tagline', '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if v_patch ? 'openHours' and char_length(coalesce(v_patch->>'openHours', '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;
  if v_patch ? 'delivery' then
    v_delivery := v_patch->>'delivery';
    if v_delivery is null or v_delivery not in ('pickup', 'runner', 'both') then raise exception 'เลือกวิธีส่งของ'; end if;
  end if;
  if v_patch ? 'pickupPointId' then
    select * into v_point from pickup_points where id = v_patch->>'pickupPointId';
    if not found then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  end if;
  update stores set
    is_open = case when v_patch ? 'isOpen' then coalesce((v_patch->>'isOpen')::boolean, is_open) else is_open end,
    preorder = case when v_patch ? 'preorder' then coalesce((v_patch->>'preorder')::boolean, preorder) else preorder end,
    tagline = case when v_patch ? 'tagline' then coalesce(nullif(trim(coalesce(v_patch->>'tagline', '')), ''), 'ร้านใหม่ในมอ') else tagline end,
    open_hours = case when v_patch ? 'openHours' then coalesce(nullif(trim(coalesce(v_patch->>'openHours', '')), ''), 'ทุกวัน') else open_hours end,
    delivery = coalesce(v_delivery, delivery),
    -- รับเองอย่างเดียว = ไม่มีค่าหิ้ว · กลับมาให้คนหิ้วส่งได้ใช้ค่าหิ้วแนะนำเริ่มต้น
    fee = case when v_delivery = 'pickup' then 0 when v_delivery is not null and fee = 0 then 10 else fee end,
    pickup_point_id = coalesce(v_point.id, pickup_point_id),
    location = case when v_point.id is not null then 'ร้านนักศึกษา · รับที่' || v_point.name else location end
  where id = s.id;
end $$;

/* ---------------- สิทธิ์: เรียกผ่าน /api/rpc (service role) เท่านั้น ---------------- */
revoke all on function
  public.cart_set_fulfil(uuid, text), public.cart_add_listing(uuid, text, boolean), public._checkout_listing_cart(uuid, text, integer)
  from public, anon, authenticated;
grant execute on function
  public.cart_set_fulfil(uuid, text), public.cart_add_listing(uuid, text, boolean), public._checkout_listing_cart(uuid, text, integer)
  to service_role;
