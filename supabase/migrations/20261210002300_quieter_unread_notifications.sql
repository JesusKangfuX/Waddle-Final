-- เงียบลง (ผลลองใช้แบบผู้ใช้เรื่องมาก ข้อ 23–24)
-- 1) จำนวนแชทยังไม่อ่านไม่นับบรรทัดระบบธรรมดา (นับเฉพาะข้อความจากคน + การ์ดข้อเสนอ/ใบเสนอราคา)
-- 2) เลิกแจ้งเตือนเรื่องที่ผู้ใช้เพิ่งทำเอง (โพสต์งาน/คำขอ/โพสต์หาฟรีแลนซ์ จ่ายเงิน เปิดร้าน ถอนเงิน) — หน้าจอขึ้นยืนยันให้แล้ว

create or replace view public.thread_view with (security_invoker = true) as
select
  th.id, th.task_id, th.listing_id, th.request_id, th.lost_found_id, th.title,
  th.last_message, th.last_at, th.created_at,
  (select array_agg(m.user_id order by m.user_id) from public.thread_members m where m.thread_id = th.id) as participant_ids,
  -- ยังไม่อ่าน = ข้อความจากอีกฝ่าย + การ์ดที่ต้องตัดสินใจ (ข้อเสนอ/ใบเสนอราคา/คำขอราคา)
  -- ไม่นับบรรทัดระบบธรรมดา ("คนรับงานเริ่มงานแล้ว" ฯลฯ) — มีในแจ้งเตือนอยู่แล้ว เคยทำให้เลขค้าง 5–9 ทั้งที่ไม่มีใครพิมพ์มา
  (select count(*)::int from public.messages msg
    join public.thread_members me on me.thread_id = msg.thread_id and me.user_id = auth.uid()
    where msg.thread_id = th.id and msg.at > me.last_read_at
      and ((msg.sender_id is not null and msg.sender_id <> auth.uid())
        or (msg.sender_id is null and (msg.offer_id is not null or msg.quote_id is not null or msg.quote_request_id is not null)))) as unread,
  th.activity_id,
  th.is_group,
  th.gig_id
from public.chat_threads th;

CREATE OR REPLACE FUNCTION public.create_job_post(p_actor uuid, p_input jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v jsonb; v_id text;
begin
  perform _require(p_actor, 'request');
  v := _job_post_input(p_input);
  insert into job_posts (requester_id, category, custom_type, mode, place, meet_at, title, detail, references_text, answers, budget_range, fixed_price, due_days)
  values (p_actor, v->>'category', v->>'custom_type', v->>'mode', v->>'place', (v->>'meet_at')::timestamptz, v->>'title', v->>'detail',
          v->>'references_text', case when jsonb_typeof(v->'answers') = 'array' then v->'answers' end, v->>'budget_range',
          (v->>'fixed_price')::int, (v->>'due_days')::int)
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.create_request(p_actor uuid, p_category text, p_title text, p_detail text, p_place jsonb, p_urgency text, p_budget integer DEFAULT NULL::integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_detail text := trim(coalesce(p_detail, ''));
  v_point text := nullif(p_place->>'pointId', '');
  v_id text;
begin
  perform _require(p_actor, 'request');
  -- เสนอราคาใช้กับ "ขอยืมของ" เท่านั้น งานอื่นผู้ฝากตั้งค่าจ้างเอง ใครว่างก็กดรับ (create_task kind custom)
  if p_category is distinct from 'borrow' then
    raise exception 'ประกาศแบบเสนอราคาใช้กับการขอยืมของเท่านั้น งานอื่นตั้งค่าจ้างแล้วโพสต์ให้ใครก็รับได้';
  end if;
  if char_length(v_title) < 4 then raise exception 'เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้อยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(v_detail) > 400 then raise exception 'รายละเอียดยาวเกิน 400 ตัวอักษร'; end if;
  if p_urgency is null or p_urgency not in ('30m','today','week') then raise exception 'เลือกความด่วน'; end if;
  if p_budget is not null and p_budget not between 5 and 500 then raise exception 'งบต้องอยู่ระหว่าง ฿5–500'; end if;
  if coalesce(trim(p_place->>'label'), '') = '' then raise exception 'ระบุสถานที่'; end if;
  if v_point is not null and not exists (select 1 from pickup_points where id = v_point) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;

  insert into service_requests (requester_id, category, title, detail, place_label, place_point_id, urgency,
                                opened_at, expires_at, budget, status)
  values (p_actor, p_category, v_title, v_detail, trim(p_place->>'label'), v_point, p_urgency,
          now(), now() + make_interval(mins => _urgency_minutes(p_urgency)), p_budget, 'open')
  returning id into v_id;
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.create_shop(p_actor uuid, p_name text, p_tagline text, p_category text, p_delivery text, p_pickup_point text, p_homemade boolean, p_preorder boolean, p_open_hours text, p_allergens text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.create_task(p_actor uuid, p_kind text, p_title text, p_pickup jsonb, p_dropoff jsonb, p_items jsonb DEFAULT '[]'::jsonb, p_fee integer DEFAULT 0, p_note text DEFAULT NULL::text, p_wait_minutes integer DEFAULT NULL::integer, p_listing_id text DEFAULT NULL::text, p_laundry jsonb DEFAULT NULL::jsonb, p_library jsonb DEFAULT NULL::jsonb, p_parcel jsonb DEFAULT NULL::jsonb, p_gift jsonb DEFAULT NULL::jsonb, p_suggested_fee integer DEFAULT NULL::integer, p_request_category text DEFAULT NULL::text, p_print jsonb DEFAULT NULL::jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_items jsonb := coalesce(p_items, '[]'::jsonb);
  v_open boolean := coalesce(p_fee, 0) = 0;
  v_fee integer := coalesce(p_fee, 0);
  v_wait integer;
  v_at timestamptz;
  v_id text;
  v_total integer := 0;
  v_pos integer := 0;
  v_item jsonb;
  v_listing listings;
  v_pickup_point text := nullif(p_pickup->>'pointId', '');
  v_dropoff_point text := nullif(p_dropoff->>'pointId', '');
begin
  perform _require(p_actor, 'request');
  perform _campus_only(p_actor);
  if p_kind is null or p_kind not in ('parcel','gift','laundry','library','market','custom') then raise exception 'ประเภทงานไม่ถูกต้อง'; end if;
  if char_length(v_title) < 2 or char_length(v_title) > 120 then raise exception 'ตั้งชื่องานให้ชัดขึ้น (2–120 ตัวอักษร)'; end if;
  if coalesce(trim(p_pickup->>'label'), '') = '' or coalesce(trim(p_dropoff->>'label'), '') = '' then raise exception 'ระบุจุดรับและจุดส่ง'; end if;
  if v_pickup_point is not null and not exists (select 1 from pickup_points where id = v_pickup_point and (owner_id is null or owner_id = p_actor))
     or v_dropoff_point is not null and not exists (select 1 from pickup_points where id = v_dropoff_point and (owner_id is null or owner_id = p_actor)) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;
  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) > 20 then raise exception 'รายการของไม่ถูกต้อง (สูงสุด 20 รายการ)'; end if;
  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;
  -- ค่าหิ้ว: คนฝากตั้งเองทุกฟอร์ม ฿5–500 · 0 = ให้คนรับงานเสนอราคา
  if not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;
  if p_request_category is not null and p_request_category not in ('buy','deliver','carry','queue','print','borrow','other') then
    raise exception 'หมวดงานไม่ถูกต้อง';
  end if;
  v_at := _scheduled_at(p_gift, p_library);
  if v_at is not null and v_at < now() then raise exception 'วันเวลาที่เลือกผ่านไปแล้ว เลือกใหม่อีกครั้ง'; end if;

  if p_kind = 'market' then
    select * into v_listing from listings where id = p_listing_id for update;
    if not found then raise exception 'ไม่พบสินค้านี้'; end if;
    if v_listing.seller_id = p_actor then raise exception 'นี่คือสินค้าของคุณเอง'; end if;
    if v_listing.status <> 'available' then raise exception 'สินค้านี้ติดจองหรือขายไปแล้ว'; end if;
    update listings set status = 'reserved' where id = v_listing.id;  -- ติดจองทันทีที่โพสต์ (D-050)
    if jsonb_array_length(v_items) = 0 then
      v_items := jsonb_build_array(jsonb_build_object('name', v_listing.title, 'qty', 1, 'price', v_listing.price));
    end if;
  end if;

  -- เวลารอคนรับ: ที่ส่งมา > งานนัดล่วงหน้า (จนก่อนเวลานัดเล็กน้อย) > ค่าตั้งต้นตามประเภท
  v_wait := case
    when p_wait_minutes between 5 and 20160 then p_wait_minutes
    when v_at is not null and floor(extract(epoch from (v_at - now())) / 60) - case when p_gift is not null then 30 else 15 end > _wait_minutes(p_kind)
      then (floor(extract(epoch from (v_at - now())) / 60) - case when p_gift is not null then 30 else 15 end)::integer
    else _wait_minutes(p_kind) end;

  insert into tasks (kind, title, requester_id, listing_id, pickup_label, pickup_point_id, dropoff_label, dropoff_point_id,
                     fee, note, expires_at, laundry, library, parcel, gift, open_price, suggested_fee, request_category, print)
  values (p_kind, v_title, p_actor, case when p_kind = 'market' then p_listing_id end,
          trim(p_pickup->>'label'), v_pickup_point, trim(p_dropoff->>'label'), v_dropoff_point,
          v_fee, nullif(trim(coalesce(p_note, '')), ''), now() + make_interval(mins => v_wait),
          p_laundry, p_library, p_parcel, p_gift, v_open, case when v_open then p_suggested_fee end, p_request_category, p_print)
  returning id into v_id;

  for v_item in select * from jsonb_array_elements(v_items) loop
    v_pos := v_pos + 1;
    if coalesce(trim(v_item->>'name'), '') = '' then raise exception 'ระบุชื่อของรายการที่ %', v_pos; end if;
    if coalesce((v_item->>'qty')::integer, 0) not between 1 and 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
    if coalesce((v_item->>'price')::integer, -1) not between 0 and 5000 then raise exception 'ราคาของต้องอยู่ระหว่าง ฿0–5,000'; end if;
    insert into task_items (task_id, position, name, qty, price, detail)
    values (v_id, v_pos, left(trim(v_item->>'name'), 80), (v_item->>'qty')::integer, (v_item->>'price')::integer,
            nullif(left(trim(coalesce(v_item->>'detail', '')), 200), ''));
    v_total := v_total + (v_item->>'qty')::integer * (v_item->>'price')::integer;
  end loop;
  update tasks set items_total = v_total where id = v_id;

  insert into task_private (task_id, contact_phone, dropoff_detail)
  values (v_id, coalesce((select phone from accounts where user_id = p_actor), ''),
          nullif(left(trim(coalesce(p_dropoff->>'privateDetail', '')), 200), ''));
  perform _event(v_id, 'open');
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.pay_task(p_actor uuid, p_task text, p_method text DEFAULT 'demo'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_method text := coalesce(p_method, 'demo');
begin
  perform _require(p_actor);
  if v_method not in ('credit', 'demo') then raise exception 'ช่องทางชำระไม่ถูกต้อง'; end if;
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ชำระได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'awaiting_payment' or t.ant_id is null then raise exception 'ชำระได้หลังมีคนรับงานแล้วเท่านั้น'; end if;
  if v_method = 'credit' then
    perform pg_advisory_xact_lock(hashtext('credit:' || p_actor::text));
    if _credit_balance(p_actor) < t.total then raise exception 'เงินในกระเป๋า Waddle ไม่พอ — เติมเงินที่หน้าแรก'; end if;
    insert into credit_entries (user_id, label, amount, task_id)
    values (p_actor, 'จ่าย “' || t.title || '” (DEMO)', -t.total, t.id);
  end if;
  update tasks set paid_with = v_method where id = t.id;
  perform _set_status(t.id, 'paid');
  perform _hold_funds(t.id);
  perform _system_message(t.thread_id,
    case when v_method = 'credit'
      then 'คนฝากชำระ ฿' || t.total || ' จากกระเป๋า Waddle (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย'
      else 'คนฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย' end);
  perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
end $function$;
CREATE OR REPLACE FUNCTION public.withdraw_earnings(p_actor uuid, p_scope text, p_amount integer, p_bank text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_store text; v_bank text := btrim(coalesce(p_bank, '')); v_avail int; p payouts;
begin
  perform _require(p_actor);
  if p_scope not in ('rider', 'shop') then raise exception 'ประเภทการถอนไม่ถูกต้อง'; end if;
  if p_amount is null or p_amount < 20 then raise exception 'ถอนขั้นต่ำ ฿20'; end if;
  if v_bank = '' or length(v_bank) > 60 then raise exception 'เลือกบัญชีที่จะรับเงิน'; end if;
  if p_scope = 'shop' then
    select id into v_store from stores where owner_id = p_actor limit 1;
    if v_store is null then raise exception 'ถอนเงินร้านได้เฉพาะ Host (เจ้าของร้าน) — ผู้ช่วยให้เคลียร์เงินกับ Host เอง'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('payout:' || p_actor::text));
  select coalesce((select sum(amount) from wallet_entries where user_id = p_actor and kind = 'release'), 0)
       - coalesce((select sum(amount) from payouts where user_id = p_actor), 0)
    into v_avail;
  if p_amount > v_avail then raise exception 'ยอดที่ถอนได้ไม่พอ'; end if;
  insert into payouts (user_id, scope, amount, bank, store_id)
  values (p_actor, p_scope, p_amount, v_bank, v_store)
  returning * into p;
  return jsonb_build_object('id', p.id, 'scope', p.scope, 'amount', p.amount, 'at', p.at, 'bank', p.bank, 'storeId', p.store_id);
end $function$;
