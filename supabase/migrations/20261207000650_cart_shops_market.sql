-- Waddle · migration 650: ตะกร้าอาหาร + สั่งอาหาร (checkout) + ร้านของนักศึกษา + ลงขายในตลาด
-- เลียนแบบ lib/data/mock/index.ts (addToCart … checkoutCart, createShop … removeProduct, createListing)
-- ราคา/ชื่อ/ตัวเลือกทุกอย่างคิดจากเมนูในฐานข้อมูล ไม่เชื่อค่าจากหน้าจอ (NFR-06)
-- ทุกฟังก์ชันที่ไม่ขึ้นต้นด้วย _ เรียกผ่าน /api/rpc/<ชื่อ> เท่านั้น (สิทธิ์ตั้งใน migration 9000)

-- รายการในงานอาหารจำว่ามาจากเมนูไหน (ใช้นับยอดขายเมื่อจบงาน) — ไม่มีใน migration 100
alter table public.task_items
  add column if not exists menu_item_id text references public.menu_items(id) on delete set null;

/* ================================================================== */
/* ตัวช่วยภายใน                                                        */
/* ================================================================== */

-- ตะกร้าของผู้ใช้ (สร้างให้ถ้ายังไม่มี) · ล็อกแถวไว้จนจบ transaction
create or replace function public._cart_for_update(p_user uuid)
returns carts language plpgsql security definer set search_path = public as $$
declare c carts;
begin
  insert into carts (user_id, pickup_point_id)
  values (p_user, (select id from pickup_points order by id = 'pp-lecture' desc, id limit 1))
  on conflict (user_id) do nothing;
  select * into c from carts where user_id = p_user for update;
  return c;
end $$;

-- ตรวจตัวเลือกที่ผู้ใช้เลือกกับ option_groups ของเมนู แล้วคืน CartLineOption[] ที่ราคามาจากเมนู
-- p_options: [{groupId, optionId}] · บังคับกลุ่มที่ required และไม่เกิน max ต่อกลุ่ม
create or replace function public._resolve_options(p_item menu_items, p_options jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_sel jsonb := coalesce(p_options, '[]'::jsonb);
  v_group jsonb;
  v_opt jsonb;
  v_count integer;
  v_out jsonb := '[]'::jsonb;
  v_pick jsonb;
begin
  if jsonb_typeof(v_sel) <> 'array' then raise exception 'ตัวเลือกไม่ถูกต้อง'; end if;
  -- ตัวเลือกที่ส่งมาต้องมีอยู่จริงในเมนู
  for v_pick in select * from jsonb_array_elements(v_sel) loop
    if not exists (
      select 1 from jsonb_array_elements(p_item.option_groups) g, jsonb_array_elements(g->'options') o
      where g->>'id' = v_pick->>'groupId' and o->>'id' = v_pick->>'optionId'
    ) then
      raise exception 'ตัวเลือกของ "%" ไม่มีในเมนูแล้ว ลองเลือกใหม่', p_item.name;
    end if;
  end loop;
  for v_group in select * from jsonb_array_elements(p_item.option_groups) loop
    v_count := 0;
    for v_opt in select * from jsonb_array_elements(v_group->'options') loop
      if exists (select 1 from jsonb_array_elements(v_sel) s
                 where s->>'groupId' = v_group->>'id' and s->>'optionId' = v_opt->>'id') then
        v_count := v_count + 1;
        v_out := v_out || jsonb_build_array(jsonb_build_object(
          'groupId', v_group->>'id', 'optionId', v_opt->>'id',
          'name', v_opt->>'name', 'price', coalesce((v_opt->>'price')::integer, 0)));
      end if;
    end loop;
    if coalesce((v_group->>'required')::boolean, false) and v_count = 0 then
      raise exception 'เลือก "%" ก่อน', v_group->>'name';
    end if;
    if v_count > coalesce((v_group->>'max')::integer, 1) then
      raise exception '"%" เลือกได้ไม่เกิน % อย่าง', v_group->>'name', coalesce((v_group->>'max')::integer, 1);
    end if;
  end loop;
  return v_out;
end $$;

-- ผู้ติดตามทั้งหมด (ฐานลูกค้า) = ผู้ติดตามตั้งต้นของข้อมูลตัวอย่าง + คนที่กดติดตามจริง
create or replace function public._followers_count(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select base_followers from storefronts where user_id = p_user), 0)
       + (select count(*)::integer from follows where followee_id = p_user)
$$;

-- บอกผู้ติดตามว่ามีของใหม่ (D-031)
create or replace function public._notify_followers(p_seller uuid, p_title text, p_href text)
returns void language plpgsql security definer set search_path = public as $$
declare v_follower uuid;
begin
  for v_follower in select follower_id from follows where followee_id = p_seller loop
    perform _notify(v_follower, 'ของใหม่จาก ' || _user_name(p_seller), p_title, p_href, 'market');
  end loop;
end $$;

/* ================================================================== */
/* ตะกร้า                                                              */
/* ================================================================== */

-- ใส่ตะกร้า · เปลี่ยนร้าน = ล้างตะกร้าเดิม (คืน replacedStore)
create or replace function public.cart_add(
  p_actor uuid,
  p_store text,
  p_item text,
  p_options jsonb default '[]'::jsonb,
  p_qty integer default 1,
  p_note text default ''
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  c carts;
  s stores;
  m menu_items;
  v_opts jsonb;
  v_replaced boolean;
  v_lines jsonb;
begin
  perform _require(p_actor);
  select * into s from stores where id = p_store;
  if not found then raise exception 'ไม่พบร้านนี้'; end if;
  select * into m from menu_items where id = p_item and store_id = s.id;
  if not found then raise exception 'ไม่พบเมนูนี้'; end if;
  if not s.is_open and not s.preorder then raise exception 'ร้านปิดอยู่ตอนนี้'; end if;
  if m.sold_out or m.stock = 0 then raise exception '% หมดแล้ว', m.name; end if;
  if p_qty is null or p_qty not between 1 and 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
  if m.stock is not null and p_qty > m.stock then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'หมายเหตุยาวเกิน 200 ตัวอักษร'; end if;
  v_opts := _resolve_options(m, p_options);

  c := _cart_for_update(p_actor);
  v_replaced := c.store_id is not null and c.store_id <> s.id and jsonb_array_length(c.lines) > 0;
  v_lines := case when c.store_id is distinct from s.id then '[]'::jsonb else c.lines end;
  if jsonb_array_length(v_lines) >= 30 then raise exception 'ตะกร้าเต็มแล้ว (สูงสุด 30 รายการ)'; end if;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object(
    'lineId', gen_id('cl'),
    'itemId', m.id,
    'name', m.name,
    'art', m.art,
    'basePrice', m.price,
    'options', v_opts,
    'qty', p_qty,
    'note', trim(coalesce(p_note, ''))));
  update carts set
    store_id = s.id,
    lines = v_lines,
    round_id = case when c.store_id is distinct from s.id then null else round_id end
  where user_id = p_actor;
  return jsonb_build_object('replacedStore', v_replaced);
end $$;

-- แก้จำนวน · 0 หรือน้อยกว่า = ลบรายการ · ตะกร้าว่าง = ล้างร้านและรอบ
create or replace function public.cart_update_qty(p_actor uuid, p_line text, p_qty integer)
returns void language plpgsql security definer set search_path = public as $$
declare c carts; v_lines jsonb;
begin
  perform _require(p_actor);
  if p_qty is null or p_qty > 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
  c := _cart_for_update(p_actor);
  if p_qty <= 0 then
    select coalesce(jsonb_agg(l), '[]'::jsonb) into v_lines
    from jsonb_array_elements(c.lines) l where l->>'lineId' is distinct from p_line;
  else
    select coalesce(jsonb_agg(case when l->>'lineId' = p_line then jsonb_set(l, '{qty}', to_jsonb(p_qty)) else l end), '[]'::jsonb)
    into v_lines from jsonb_array_elements(c.lines) l;
  end if;
  update carts set
    lines = v_lines,
    store_id = case when jsonb_array_length(v_lines) = 0 then null else store_id end,
    round_id = case when jsonb_array_length(v_lines) = 0 then null else round_id end
  where user_id = p_actor;
end $$;

create or replace function public.cart_set_pickup(p_actor uuid, p_point text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  if not exists (select 1 from pickup_points where id = p_point) then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  perform _cart_for_update(p_actor);
  update carts set pickup_point_id = p_point where user_id = p_actor;
end $$;

-- เลือกรอบสั่งรวม (null = ไม่ใช้รอบ) · เลือกรอบแล้วจุดรับเปลี่ยนตามรอบ
create or replace function public.cart_set_round(p_actor uuid, p_round text)
returns void language plpgsql security definer set search_path = public as $$
declare c carts; r order_rounds;
begin
  perform _require(p_actor);
  c := _cart_for_update(p_actor);
  if p_round is null then
    update carts set round_id = null where user_id = p_actor;
    return;
  end if;
  select * into r from order_rounds where id = p_round;
  if not found then raise exception 'ไม่พบรอบสั่งรวมนี้'; end if;
  if c.store_id is not null and r.store_id <> c.store_id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
  update carts set round_id = r.id, pickup_point_id = coalesce(r.pickup_point_id, pickup_point_id) where user_id = p_actor;
end $$;

create or replace function public.cart_clear(p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  perform _cart_for_update(p_actor);
  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
end $$;

/* ================================================================== */
/* สั่งอาหาร: ตะกร้า → งาน                                              */
/* ================================================================== */
-- ร้านนักศึกษาแบบรับเอง / สั่งรวมรอบ = มีคนรับงานอยู่แล้ว → รอจ่ายทันที · อื่น ๆ = ขึ้นบอร์ดรอมดรับ
create or replace function public.checkout_cart(p_actor uuid, p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  c carts;
  s stores;
  r order_rounds;
  m menu_items;
  v_line jsonb;
  v_opts jsonb;
  v_need record;
  v_shop_pickup boolean;
  v_pre boolean;
  v_shop_point pickup_points;
  v_point pickup_points;
  v_fee integer;
  v_ant uuid;
  v_id text;
  v_pos integer := 0;
  v_total integer := 0;
  v_price integer;
  v_detail text;
  v_thread text;
  v_summary text;
begin
  perform _require(p_actor, 'request');
  c := _cart_for_update(p_actor);
  select * into s from stores where id = c.store_id;
  if not found or jsonb_array_length(c.lines) = 0 then raise exception 'ตะกร้าว่าง'; end if;
  if s.owner_id = p_actor then raise exception 'สั่งซื้อจากร้านของตัวเองไม่ได้'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;

  -- ของต้องพอ (รวมจำนวนของเมนูเดียวกันทุกบรรทัด) แล้วค่อยตัดสต็อก — ล็อกแถวเมนูไว้กันขายเกิน
  for v_need in
    select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty
    from jsonb_array_elements(c.lines) l group by 1
  loop
    select * into m from menu_items where id = v_need.item_id and store_id = s.id for update;
    if not found then raise exception 'มีเมนูที่ร้านเลิกขายแล้วในตะกร้า ลบออกก่อนสั่ง'; end if;
    if m.sold_out then raise exception '% หมดแล้ว', m.name; end if;
    if m.stock is not null and m.stock < v_need.qty then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  end loop;
  update menu_items mi set stock = mi.stock - n.qty
  from (select l->>'itemId' as item_id, sum((l->>'qty')::integer)::integer as qty
        from jsonb_array_elements(c.lines) l group by 1) n
  where mi.id = n.item_id and mi.stock is not null;

  v_shop_pickup := s.owner_id is not null and s.delivery = 'pickup';
  select * into v_shop_point from pickup_points where id = s.pickup_point_id;
  select * into v_point from pickup_points where id = c.pickup_point_id;
  if c.round_id is not null and not v_shop_pickup then
    select * into r from order_rounds where id = c.round_id for update;
    if found then
      if r.store_id <> s.id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
      if r.depart_at <= now() then raise exception 'รอบนี้ออกเดินทางไปแล้ว เลือกรอบใหม่หรือไม่ใช้รอบ'; end if;
      if r.slots_left <= 0 then raise exception 'รอบนี้เต็มแล้ว'; end if;
      if r.ant_id = p_actor then raise exception 'คุณเป็นคนหิ้วรอบนี้เอง สั่งผ่านรอบนี้ไม่ได้'; end if;
      update order_rounds set slots_left = slots_left - 1 where id = r.id;
    end if;
  end if;

  v_ant := case when v_shop_pickup then s.owner_id when r.id is not null then r.ant_id end;
  v_pre := v_ant is not null;
  v_fee := case when v_shop_pickup then 0 when r.id is not null then r.fee_share else s.fee end;
  if v_pre and is_blocked_between(p_actor, v_ant) then raise exception 'สั่งจากร้านหรือรอบนี้ไม่ได้'; end if;

  insert into tasks (kind, title, status, requester_id, ant_id, store_id, round_id,
                     pickup_label, dropoff_label, dropoff_point_id, fee, note, eta_min, expires_at)
  values ('food', s.name, case when v_pre then 'awaiting_payment' else 'open' end, p_actor, v_ant, s.id, r.id,
          s.name || ' · ' || s.location,
          case when v_shop_pickup then 'รับเองที่ ' || coalesce(v_shop_point.name, 'จุดนัดรับของร้าน')
               else coalesce(v_point.name, 'จุดนัดรับ') end,
          case when v_shop_pickup then v_shop_point.id else v_point.id end,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), s.eta_min,
          case when v_pre then null else now() + make_interval(mins => _wait_minutes('food')) end)
  returning id into v_id;

  -- รายการ: ราคา = ราคาเมนูปัจจุบัน + ตัวเลือก (คิดใหม่จากเมนู ณ ตอนสั่ง)
  for v_line in select * from jsonb_array_elements(c.lines) loop
    v_pos := v_pos + 1;
    select * into m from menu_items where id = v_line->>'itemId';
    v_opts := _resolve_options(m,
      coalesce((select jsonb_agg(jsonb_build_object('groupId', o->>'groupId', 'optionId', o->>'optionId'))
                from jsonb_array_elements(v_line->'options') o), '[]'::jsonb));
    v_price := m.price + coalesce((select sum((o->>'price')::integer) from jsonb_array_elements(v_opts) o), 0);
    select nullif(concat_ws(' · ', nullif(string_agg(o->>'name', ' · '), ''), nullif(trim(coalesce(v_line->>'note', '')), '')), '')
    into v_detail from jsonb_array_elements(v_opts) o;
    insert into task_items (task_id, position, name, qty, price, detail, menu_item_id)
    values (v_id, v_pos, m.name, (v_line->>'qty')::integer, v_price, left(v_detail, 200), m.id);
    v_total := v_total + v_price * (v_line->>'qty')::integer;
  end loop;
  update tasks set items_total = v_total where id = v_id;

  insert into task_private (task_id, contact_phone)
  values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''));
  perform _event(v_id, 'open');

  if v_pre then
    perform _event(v_id, 'awaiting_payment');
    v_thread := _ensure_task_thread(v_id);
    perform _system_message(v_thread, case when v_shop_pickup
      then s.name || ' รับออเดอร์แล้ว · ชำระ (DEMO) แล้วนัดรับที่จุดนัดรับของร้าน'
      else _user_name(v_ant) || ' รับงานแล้ว (สั่งรวมรอบ) · ชำระ (DEMO) เพื่อเริ่มงาน' end);
    select string_agg((l->>'name') || ' × ' || (l->>'qty'), ', ') into v_summary from jsonb_array_elements(c.lines) l;
    if v_shop_pickup then
      perform _notify(v_ant, 'ออเดอร์ใหม่เข้าร้าน', _user_name(p_actor) || ' สั่ง ' || v_summary, '/shop/manage');
    else
      perform _notify(v_ant, 'มีคนสั่งรวมรอบ', _user_name(p_actor) || ' สั่ง ' || v_summary, '/ant/jobs/' || v_id);
    end if;
  end if;

  update carts set store_id = null, lines = '[]'::jsonb, round_id = null where user_id = p_actor;
  return v_id;
end $$;

-- จบงานอาหาร → นับยอดขายของเมนู (ใช้จัด "ขายดีตอนนี้")
create or replace function public._bump_sold_count()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update menu_items m set sold_count = m.sold_count + i.qty
  from (select menu_item_id, sum(qty)::integer as qty from task_items
        where task_id = new.id and menu_item_id is not null group by 1) i
  where m.id = i.menu_item_id;
  return new;
end $$;

drop trigger if exists tasks_food_sold_count on public.tasks;
create trigger tasks_food_sold_count
  after update of status on public.tasks
  for each row
  when (new.status = 'released' and old.status is distinct from 'released' and new.kind = 'food' and new.store_id is not null)
  execute function public._bump_sold_count();

/* ================================================================== */
/* ร้านของนักศึกษา (FR-31..34)                                         */
/* ================================================================== */
create or replace function public.create_shop(
  p_actor uuid,
  p_name text,
  p_tagline text,
  p_category text,
  p_delivery text,
  p_pickup_point text,
  p_homemade boolean,
  p_preorder boolean,
  p_open_hours text,
  p_allergens text default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_point pickup_points;
  v_id text;
begin
  perform _require(p_actor, 'sell');
  if exists (select 1 from stores where owner_id = p_actor) then raise exception 'บัญชีนี้มีร้านแล้ว'; end if;
  if char_length(v_name) < 3 then raise exception 'ตั้งชื่อร้านอย่างน้อย 3 ตัวอักษร'; end if;
  if char_length(v_name) > 40 then raise exception 'ชื่อร้านยาวเกิน 40 ตัวอักษร'; end if;
  if p_category is null or p_category not in ('rice','noodle','drink','snack','healthy','dessert') then
    raise exception 'เลือกหมวดร้าน';
  end if;
  if p_delivery is null or p_delivery not in ('pickup','runner') then raise exception 'เลือกวิธีส่งของ'; end if;
  if coalesce(p_homemade, false) and coalesce(trim(p_allergens), '') = '' then
    raise exception 'ของกินทำเองต้องระบุส่วนผสมที่อาจแพ้';
  end if;
  select * into v_point from pickup_points where id = p_pickup_point;
  if not found then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  if char_length(coalesce(p_tagline, '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(coalesce(p_allergens, '')) > 200 then raise exception 'ส่วนผสมที่อาจแพ้ยาวเกิน 200 ตัวอักษร'; end if;
  if char_length(coalesce(p_open_hours, '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;

  insert into stores (id, name, category, tagline, location, rating, rating_count, eta_min, fee, distance_m,
                      is_open, open_hours, tone, is_example, owner_id, homemade, preorder, delivery,
                      pickup_point_id, allergens)
  values (gen_id('shop'), v_name, p_category,
          coalesce(nullif(trim(coalesce(p_tagline, '')), ''), 'ร้านใหม่ในมอ'),
          'ร้านนักศึกษา · รับที่' || v_point.name, 5, 0, 10,
          case when p_delivery = 'pickup' then 0 else 10 end, 300,
          true, coalesce(nullif(trim(coalesce(p_open_hours, '')), ''), 'ทุกวัน'), 'grass', false, p_actor,
          coalesce(p_homemade, false), coalesce(p_preorder, false), p_delivery, v_point.id,
          nullif(trim(coalesce(p_allergens, '')), ''))
  returning id into v_id;
  perform _notify(p_actor, 'เปิดร้านแล้ว', v_name || ' พร้อมขาย เพิ่มสินค้าชิ้นแรกได้เลย', '/shop/manage', 'system');
  return v_id;
end $$;

-- p_patch: { isOpen?, tagline?, openHours?, preorder? }
create or replace function public.update_shop(p_actor uuid, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare s stores; v_patch jsonb := coalesce(p_patch, '{}'::jsonb);
begin
  perform _require(p_actor);
  select * into s from stores where owner_id = p_actor for update;
  if not found then raise exception 'ยังไม่มีร้าน'; end if;
  if v_patch ? 'tagline' and char_length(coalesce(v_patch->>'tagline', '')) > 80 then raise exception 'คำโปรยยาวเกิน 80 ตัวอักษร'; end if;
  if v_patch ? 'openHours' and char_length(coalesce(v_patch->>'openHours', '')) > 60 then raise exception 'เวลาเปิดยาวเกิน 60 ตัวอักษร'; end if;
  update stores set
    is_open = case when v_patch ? 'isOpen' then coalesce((v_patch->>'isOpen')::boolean, is_open) else is_open end,
    preorder = case when v_patch ? 'preorder' then coalesce((v_patch->>'preorder')::boolean, preorder) else preorder end,
    tagline = case when v_patch ? 'tagline' then coalesce(nullif(trim(coalesce(v_patch->>'tagline', '')), ''), 'ร้านใหม่ในมอ') else tagline end,
    open_hours = case when v_patch ? 'openHours' then coalesce(nullif(trim(coalesce(v_patch->>'openHours', '')), ''), 'ทุกวัน') else open_hours end
  where id = s.id;
end $$;

create or replace function public.add_product(
  p_actor uuid,
  p_name text,
  p_description text,
  p_price integer,
  p_stock integer,
  p_allergens text default null
) returns text language plpgsql security definer set search_path = public as $$
declare
  s stores;
  v_name text := trim(coalesce(p_name, ''));
  v_id text;
begin
  perform _require(p_actor, 'sell');
  select * into s from stores where owner_id = p_actor;
  if not found then raise exception 'เปิดร้านก่อน'; end if;
  if char_length(v_name) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
  if char_length(v_name) > 50 then raise exception 'ชื่อสินค้ายาวเกิน 50 ตัวอักษร'; end if;
  if p_price is null or p_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  if p_stock is not null and p_stock not between 0 and 999 then raise exception 'จำนวนต้องอยู่ระหว่าง 0–999'; end if;
  if char_length(coalesce(p_description, '')) > 200 then raise exception 'รายละเอียดยาวเกิน 200 ตัวอักษร'; end if;
  if s.homemade and coalesce(trim(coalesce(p_allergens, s.allergens)), '') = '' then raise exception 'ระบุส่วนผสมที่อาจแพ้'; end if;
  insert into menu_items (id, store_id, name, description, price, section, art, option_groups, stock, allergens, sold_count)
  values (gen_id('p'), s.id, v_name, trim(coalesce(p_description, '')), p_price, 'สินค้า', s.category, '[]'::jsonb,
          p_stock, coalesce(nullif(trim(coalesce(p_allergens, '')), ''), s.allergens), 0)
  returning id into v_id;
  perform _notify_followers(p_actor, v_name, '/food/' || s.id || '/' || v_id);
  return v_id;
end $$;

-- p_patch: { price?, stock? (null = ไม่จำกัด), name?, description? }
create or replace function public.update_product(p_actor uuid, p_product text, p_patch jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  m menu_items;
  v_patch jsonb := coalesce(p_patch, '{}'::jsonb);
  v_name text;
  v_price integer;
  v_stock integer;
begin
  perform _require(p_actor);
  select mi.* into m from menu_items mi join stores s on s.id = mi.store_id
  where mi.id = p_product and s.owner_id = p_actor for update of mi;
  if not found then raise exception 'ไม่พบสินค้า'; end if;
  if v_patch ? 'name' then
    v_name := trim(coalesce(v_patch->>'name', ''));
    if char_length(v_name) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
    if char_length(v_name) > 50 then raise exception 'ชื่อสินค้ายาวเกิน 50 ตัวอักษร'; end if;
  end if;
  if v_patch ? 'price' then
    v_price := (v_patch->>'price')::integer;
    if v_price is null or v_price not between 5 and 500 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–500'; end if;
  end if;
  if v_patch ? 'stock' then
    v_stock := (v_patch->>'stock')::integer;
    if v_stock is not null and v_stock not between 0 and 999 then raise exception 'จำนวนต้องอยู่ระหว่าง 0–999'; end if;
  end if;
  if v_patch ? 'description' and char_length(coalesce(v_patch->>'description', '')) > 200 then
    raise exception 'รายละเอียดยาวเกิน 200 ตัวอักษร';
  end if;
  update menu_items set
    name = case when v_patch ? 'name' then v_name else name end,
    price = case when v_patch ? 'price' then v_price else price end,
    stock = case when v_patch ? 'stock' then v_stock else stock end,
    description = case when v_patch ? 'description' then trim(coalesce(v_patch->>'description', '')) else description end
  where id = m.id;
end $$;

create or replace function public.remove_product(p_actor uuid, p_product text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require(p_actor);
  delete from menu_items mi using stores s
  where mi.id = p_product and s.id = mi.store_id and s.owner_id = p_actor;
end $$;

/* ================================================================== */
/* ลงขายในตลาด                                                         */
/* ================================================================== */
-- mock ใช้สิทธิ์ "request" (ผู้ใช้ที่ยืนยันแล้ว) ไม่ใช่ "sell" — คงไว้ตาม mock
create or replace function public.create_listing(
  p_actor uuid,
  p_title text,
  p_price integer,
  p_condition text,
  p_category text,
  p_description text,
  p_pickup_point text
) returns text language plpgsql security definer set search_path = public as $$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_id text;
  v_fans integer;
begin
  perform _require(p_actor, 'sell');  -- คนขาย = คน มจธ. ที่ยืนยันบัตรแล้วเท่านั้น (CONTINUE.md ข้อ 4)
  if char_length(v_title) < 2 then raise exception 'ใส่ชื่อสินค้า'; end if;
  if char_length(v_title) > 80 then raise exception 'ชื่อสินค้ายาวเกิน 80 ตัวอักษร'; end if;
  if p_price is null or p_price not between 5 and 50000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿5–50,000'; end if;
  if p_condition is null or p_condition not in ('new','like_new','good','fair') then raise exception 'เลือกสภาพสินค้า'; end if;
  if p_category is null or p_category not in ('food','snack','drink','dorm','sticker','stationery','craft','book','electronics','fashion','sport','other') then
    raise exception 'เลือกหมวดสินค้า';
  end if;
  if char_length(coalesce(p_description, '')) > 600 then raise exception 'รายละเอียดยาวเกิน 600 ตัวอักษร'; end if;
  if not exists (select 1 from pickup_points where id = p_pickup_point) then raise exception 'ไม่พบจุดนัดรับที่เลือก'; end if;
  insert into listings (seller_id, title, price, condition, category, description, pickup_point_id, tone, status, sold_count, is_example)
  values (p_actor, v_title, p_price, p_condition, p_category, trim(coalesce(p_description, '')), p_pickup_point,
          'orange', 'available', 0, false)
  returning id into v_id;
  v_fans := _followers_count(p_actor);
  if v_fans > 0 then
    perform _notify(p_actor, 'แจ้งผู้ติดตามแล้ว', 'บอกผู้ติดตาม ' || v_fans || ' คนว่าคุณลง "' || v_title || '"',
      '/users/' || p_actor, 'market');
  end if;
  perform _notify_followers(p_actor, v_title, '/market/' || v_id);
  return v_id;
end $$;
