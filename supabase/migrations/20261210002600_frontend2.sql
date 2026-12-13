-- Waddle · รวม frontend2 (Waddle-frontend2 · 10 ธ.ค.) เข้ากับฐานจริง
--
-- 1. คูปองแบบกรอกโค้ด (D-120 · migration 20261210002500) เลิกใช้ → ใช้ระบบเหรียญ/คูปองของ frontend ใหม่แทน
--    เหรียญ: เช็กอินรายวัน · ดูโฆษณา (DEMO) · ภารกิจรายวัน → แลกคูปอง "ส่วนลด" หรือ "ส่งฟรี" (ใช้ได้ 14 วัน)
--    คูปองใช้ตอนชำระเงิน: Waddle ออกส่วนลดให้ คนรับงาน/ร้านได้เงินเต็มเท่าเดิม
--    ค่าคงที่ต้องตรงกับ lib/rewards.ts (CHECKIN_REWARDS · AD_REWARD · AD_DAILY_MAX · COUPON_DAYS · QUESTS · REWARD_SHOP)
-- 2. ค่าหิ้วขั้นต่ำ ฿10 (เดิม ฿5) · ตะกร้าอาหาร: ขั้นต่ำตามจำนวนชิ้น (฿10 / 4 ชิ้นขึ้นไป ฿15 / 6 ชิ้นขึ้นไป ฿20)
--    ตะกร้าหลายสถานที่: together = งานเดียว ค่าหิ้ว × จำนวนสถานที่ (รวมขั้นต่ำ ฿20) · split = แยกงานละสถานที่
-- 3. งานที่รอคนรับไม่ปิดเองตามเวลาแล้ว (ค้างจนมีคนรับหรือคนฝากยกเลิก)
--    รับงานแล้วคนฝากไม่จ่ายใน 15 นาที → งานกลับขึ้นบอร์ด (เหตุผล unpaid)
-- 4. คนฝากยกเลิกเองได้เฉพาะก่อนจ่าย · หลังจ่ายให้คนรับงานกดยกเลิกให้ (runner_cancel_job) ระบบคืนเงินเต็ม
-- 5. ใบเสร็จค่าของ (submit_receipt): งานฝากซื้อ/พัสดุ/ของขวัญที่มีค่าของ ต้องส่งรูปใบเสร็จก่อนแจ้งส่งของ · คืนส่วนต่างงบให้คนฝาก
-- 6. ร้านแจ้ง "พร้อมให้รับ" (mark_order_ready) · ฟรีแลนซ์ขอเลื่อนกำหนดส่ง (extend_freelance_deadline)
-- 7. ถอนรายได้เข้ากระเป๋า Waddle (bank = WADDLE_WALLET) · สินค้าในร้าน: รูป หมวด ตัวเลือก · กิจกรรม: โปสเตอร์ ปิดรับสมัคร ฯลฯ
--    ผลงานฟรีแลนซ์ได้ถึง 20 ชิ้น มีรูปอย่างเดียวได้ บอกชื่อลูกค้าได้ · ตลาด: สั่งแล้วสินค้าไม่ติดจอง

/* ================================================================== */
/* 1. เลิกใช้คูปองแบบกรอกโค้ด (D-120)                                     */
/* ================================================================== */
drop function if exists public.list_vouchers(uuid, text);
drop function if exists public.claim_voucher(uuid, text);
drop function if exists public.quote_voucher(uuid, text, text);
drop function if exists public._voucher_json(uuid, public.vouchers, public.tasks);
drop function if exists public._voucher_quote(uuid, public.vouchers, public.tasks);
drop function if exists public._voucher_by_code(text, boolean);
drop function if exists public._voucher_task(uuid, text);
drop function if exists public._voucher_kinds_label(text[]);
drop function if exists public.pay_task(uuid, text, text, text);
drop view if exists public.task_view;
alter table public.tasks drop column if exists payable, drop column if exists voucher_discount,
  drop column if exists voucher_code, drop column if exists voucher_id;
drop table if exists public.voucher_redemptions, public.user_vouchers, public.vouchers;

/* ================================================================== */
/* 2. เหรียญ + คูปอง                                                     */
/* ================================================================== */
create table public.coin_entries (
  id text primary key default public.gen_id('co'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  amount integer not null,
  kind text not null check (kind in ('checkin', 'ad', 'quest', 'redeem', 'seed')),
  ref text,                       -- ภารกิจ (order/review/listing) หรือคูปองที่แลก
  day date not null default ((now() at time zone 'Asia/Bangkok')::date),
  streak integer,                 -- เช็กอิน: วันที่เท่าไรของการเช็กอินติดกัน
  at timestamptz not null default now()
);
create index coin_entries_user on public.coin_entries (user_id, at desc);
create unique index coin_one_checkin_per_day on public.coin_entries (user_id, day) where kind = 'checkin';
create unique index coin_one_quest_per_day on public.coin_entries (user_id, day, ref) where kind = 'quest';

create table public.user_coupons (
  id text primary key default public.gen_id('cp'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('discount', 'freeship')),
  amount integer not null check (amount > 0),
  label text not null,
  cost integer not null default 0,
  at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  task_id text references public.tasks(id) on delete set null
);
create index user_coupons_user on public.user_coupons (user_id, at desc);

alter table public.coin_entries enable row level security;
alter table public.user_coupons enable row level security;
revoke all on public.coin_entries, public.user_coupons from anon, authenticated;

alter table public.tasks
  add column coupon_id text references public.user_coupons(id) on delete set null,
  add column coupon_label text,
  add column coupon_amount integer not null default 0 check (coupon_amount >= 0),
  add column payable integer generated always as (greatest(items_total + fee - coupon_amount, 0)) stored,
  add column ready_at timestamptz,
  add column receipt jsonb;
comment on column public.tasks.payable is 'ยอดที่คนฝากจ่ายจริง = total − ส่วนลดคูปอง';
comment on column public.tasks.receipt is 'ใบเสร็จค่าของ {photo, amount, budget, refund, at} · photo = path ใน bucket handoff';

-- ค่าคงที่ (ตรงกับ lib/rewards.ts)
create or replace function public._reward_shop()
returns table (id text, kind text, amount integer, label text, cost integer)
language sql immutable set search_path = public as $$
  values ('d5', 'discount', 5, 'ส่วนลด ฿5', 600), ('d10', 'discount', 10, 'ส่วนลด ฿10', 1200),
         ('f10', 'freeship', 10, 'ส่งฟรี ฿10', 1200), ('f15', 'freeship', 15, 'ส่งฟรี ฿15', 1500),
         ('f25', 'freeship', 25, 'ส่งฟรี ฿25', 2500), ('f40', 'freeship', 40, 'ส่งฟรี ฿40', 3800)
$$;

create or replace function public._quests()
returns table (id text, title text, hint text, reward integer, goal integer, href text, ord integer)
language sql immutable set search_path = public as $$
  values ('order', 'ฝากงานหรือสั่งอาหาร 1 รายการ', 'วันนี้ฝากหิ้ว ปริ้นงาน หรือสั่งอาหารผ่านแอป', 15, 1, '/request/new', 1),
         ('review', 'เขียนรีวิว 1 รายการ', 'ให้ดาวคนรับงานหรือร้านที่เพิ่งใช้บริการ', 10, 1, '/tasks', 2),
         ('listing', 'ลงขายของในตลาด 1 ชิ้น', 'ลงของมือสองหรือขนมของคุณ', 10, 1, '/market', 3)
$$;

create or replace function public._bkk_today() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Asia/Bangkok')::date $$;

create or replace function public._coins(p_user uuid) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::integer from coin_entries where user_id = p_user
$$;

-- ภารกิจวันนี้ทำไปกี่ครั้ง
create or replace function public._quest_progress(p_user uuid, p_quest text) returns integer
language sql stable security definer set search_path = public as $$
  select case p_quest
    when 'order' then (select count(*) from tasks where requester_id = p_user and kind <> 'freelance'
                       and (created_at at time zone 'Asia/Bangkok')::date = _bkk_today())
    when 'review' then (select count(*) from reviews where from_id = p_user and (at at time zone 'Asia/Bangkok')::date = _bkk_today())
    when 'listing' then (select count(*) from listings where seller_id = p_user and (created_at at time zone 'Asia/Bangkok')::date = _bkk_today())
    else 0 end::integer
$$;

-- เช็กอินติดกันกี่วัน (ขาดเกิน 1 วัน = 0)
create or replace function public._checkin_streak(p_user uuid, out streak integer, out today boolean)
language plpgsql stable security definer set search_path = public as $$
declare e coin_entries;
begin
  select * into e from coin_entries where user_id = p_user and kind = 'checkin' order by day desc limit 1;
  today := found and e.day = _bkk_today();
  streak := case when found and e.day >= _bkk_today() - 1 then coalesce(e.streak, 0) else 0 end;
end $$;

create or replace function public._coupon_json(c user_coupons) returns jsonb
language sql immutable set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'kind', c.kind, 'amount', c.amount, 'label', c.label, 'cost', c.cost,
    'at', c.at, 'expiresAt', c.expires_at, 'usedAt', c.used_at))
$$;

create or replace function public.list_my_coupons(p_actor uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(_coupon_json(c) order by c.expires_at), '[]'::jsonb)
  from user_coupons c where c.user_id = p_actor and c.used_at is null and c.expires_at > now()
$$;

create or replace function public.get_rewards(p_actor uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s record;
begin
  perform _require(p_actor);
  s := _checkin_streak(p_actor);
  return jsonb_build_object(
    'coins', _coins(p_actor),
    'streak', s.streak,
    'checkedInToday', s.today,
    'cycleDone', case when s.streak = 0 then 0 when s.today then ((s.streak - 1) % 7) + 1 else s.streak % 7 end,
    'adsWatched', (select count(*) from coin_entries where user_id = p_actor and kind = 'ad' and day = _bkk_today()),
    'quests', (select jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'hint', q.hint, 'reward', q.reward,
                 'goal', q.goal, 'href', q.href, 'progress', least(q.goal, _quest_progress(p_actor, q.id)),
                 'claimed', exists (select 1 from coin_entries e where e.user_id = p_actor and e.kind = 'quest'
                                    and e.ref = q.id and e.day = _bkk_today())) order by q.ord) from _quests() q),
    'coupons', list_my_coupons(p_actor),
    'log', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'label', e.label, 'amount', e.amount, 'at', e.at) order by e.at desc)
              from (select * from coin_entries where user_id = p_actor order by at desc limit 60) e), '[]'::jsonb));
end $$;

create or replace function public.check_in(p_actor uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare s record; v_streak integer; v_reward integer;
begin
  perform _require(p_actor);
  perform pg_advisory_xact_lock(hashtext('coins:' || p_actor::text));
  s := _checkin_streak(p_actor);
  if s.today then raise exception 'วันนี้เช็กอินแล้ว กลับมาใหม่พรุ่งนี้นะ'; end if;
  v_streak := s.streak + 1;
  v_reward := (array[10, 10, 20, 20, 30, 30, 60])[((v_streak - 1) % 7) + 1];
  insert into coin_entries (user_id, label, amount, kind, streak)
  values (p_actor, 'เช็กอินวันที่ ' || (((v_streak - 1) % 7) + 1), v_reward, 'checkin', v_streak);
  return v_reward;
end $$;

create or replace function public.watch_ad(p_actor uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v_n integer;
begin
  perform _require(p_actor);
  perform pg_advisory_xact_lock(hashtext('coins:' || p_actor::text));
  select count(*) into v_n from coin_entries where user_id = p_actor and kind = 'ad' and day = _bkk_today();
  if v_n >= 5 then raise exception 'วันนี้ดูโฆษณาครบแล้ว พรุ่งนี้มาดูใหม่ได้'; end if;
  insert into coin_entries (user_id, label, amount, kind) values (p_actor, 'ดูโฆษณา (DEMO) ครั้งที่ ' || (v_n + 1), 15, 'ad');
  return 15;
end $$;

create or replace function public.claim_quest(p_actor uuid, p_quest text) returns integer
language plpgsql security definer set search_path = public as $$
declare q record;
begin
  perform _require(p_actor);
  perform pg_advisory_xact_lock(hashtext('coins:' || p_actor::text));
  select * into q from _quests() where id = p_quest;
  if not found then raise exception 'ไม่พบภารกิจนี้'; end if;
  if exists (select 1 from coin_entries where user_id = p_actor and kind = 'quest' and ref = p_quest and day = _bkk_today()) then
    raise exception 'รับเหรียญภารกิจนี้ไปแล้ว';
  end if;
  if _quest_progress(p_actor, p_quest) < q.goal then raise exception 'ยังทำภารกิจไม่ครบ'; end if;
  insert into coin_entries (user_id, label, amount, kind, ref) values (p_actor, 'ภารกิจ: ' || q.title, q.reward, 'quest', p_quest);
  return q.reward;
end $$;

create or replace function public.redeem_coupon(p_actor uuid, p_offer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o record; c user_coupons;
begin
  perform _require(p_actor);
  perform pg_advisory_xact_lock(hashtext('coins:' || p_actor::text));
  select * into o from _reward_shop() where id = p_offer;
  if not found then raise exception 'ไม่พบคูปองนี้'; end if;
  if _coins(p_actor) < o.cost then raise exception 'เหรียญไม่พอ ทำภารกิจเพิ่มได้เลย'; end if;
  insert into user_coupons (user_id, kind, amount, label, cost, expires_at)
  values (p_actor, o.kind, o.amount, o.label, o.cost, now() + interval '14 days') returning * into c;
  insert into coin_entries (user_id, label, amount, kind, ref) values (p_actor, 'แลก' || o.label, -o.cost, 'redeem', c.id);
  return _coupon_json(c);
end $$;

-- ส่วนลดที่คูปองลดได้จริงกับงานนี้ (0 = ใช้ไม่ได้) · ตรงกับ couponValue() ใน lib/rewards.ts
create or replace function public._coupon_value(c user_coupons, t tasks) returns integer
language sql immutable set search_path = public as $$
  select case when c.kind = 'freeship'
    then case when t.kind in ('freelance', 'market') or t.open_price then 0 else least(c.amount, t.fee) end
    else least(c.amount, t.total) end
$$;

/* ---------------- ชำระเงิน + คูปอง ---------------- */
create or replace function public.pay_task(p_actor uuid, p_task text, p_method text default 'demo', p_coupon text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; c user_coupons; v_method text := coalesce(p_method, 'demo'); v_pay integer; v_off integer := 0;
begin
  perform _require(p_actor);
  if v_method not in ('credit', 'demo') then raise exception 'ช่องทางชำระไม่ถูกต้อง'; end if;
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ชำระได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'awaiting_payment' or t.ant_id is null then raise exception 'ชำระได้หลังมีคนรับงานแล้วเท่านั้น'; end if;
  if nullif(btrim(coalesce(p_coupon, '')), '') is not null then
    select * into c from user_coupons where id = btrim(p_coupon) and user_id = p_actor for update;
    if found and c.used_at is null and c.expires_at > now() then v_off := _coupon_value(c, t); end if;
    if v_off <= 0 then raise exception 'ใช้คูปองนี้กับงานนี้ไม่ได้'; end if;
    update user_coupons set used_at = now(), task_id = t.id where id = c.id;
    update tasks set coupon_id = c.id, coupon_label = c.label, coupon_amount = v_off where id = t.id;
  end if;
  v_pay := t.total - v_off;
  if v_method = 'credit' then
    perform pg_advisory_xact_lock(hashtext('credit:' || p_actor::text));
    if _credit_balance(p_actor) < v_pay then raise exception 'เงินในกระเป๋า Waddle ไม่พอ — เติมเงินที่หน้าแรก'; end if;
    if v_pay > 0 then
      insert into credit_entries (user_id, label, amount, task_id) values (p_actor, 'จ่าย “' || t.title || '” (DEMO)', -v_pay, t.id);
    end if;
  end if;
  update tasks set paid_with = v_method where id = t.id;
  perform _set_status(t.id, 'paid');
  perform _hold_funds(t.id);
  perform _system_message(t.thread_id,
    case when v_off > 0
      then 'คนฝากชำระ ฿' || v_pay || case when v_method = 'credit' then ' จากกระเป๋า Waddle' else '' end
        || ' (DEMO) แล้ว · ใช้' || c.label || ' ลด ฿' || v_off || ' (Waddle ออกให้) · เงินพักกลาง ฿' || t.total || ' เริ่มงานได้เลย'
      when v_method = 'credit'
      then 'คนฝากชำระ ฿' || t.total || ' จากกระเป๋า Waddle (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย'
      else 'คนฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย' end);
  perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
end $$;

/* ---------------- คืนเงิน: คืนเฉพาะที่จ่ายจริง + คืนคูปอง ---------------- */
create or replace function public._credit_refund_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare t tasks; v_back integer;
begin
  if new.kind = 'refund' and old.kind = 'hold' and new.amount > 0 then
    select * into t from tasks where id = new.task_id;
    v_back := greatest(new.amount - coalesce(t.coupon_amount, 0), 0);
    if t.paid_with = 'credit' and v_back > 0 then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนเงิน “' || t.title || '” (DEMO)', v_back, t.id);
    end if;
    -- คืนเต็มก้อน (ยังไม่โอนให้ใคร) → คืนคูปอง · งานกลับไปจ่ายใหม่ได้โดยไม่มีส่วนลดค้าง
    if t.coupon_id is not null and new.amount >= t.total then
      update user_coupons set used_at = null, task_id = null where id = t.coupon_id;
      update tasks set coupon_id = null, coupon_label = null, coupon_amount = 0 where id = t.id;
    end if;
  end if;
  return new;
end $$;

create or replace function public._refund_holds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_held integer;
begin
  select * into t from tasks where id = p_task;
  select sum(amount) into v_held from wallet_entries where task_id = p_task and kind = 'hold';
  update wallet_entries set kind = 'refund', at = now() where task_id = p_task and kind = 'hold';
  perform _notify(t.requester_id, 'คืนเงินแล้ว (DEMO)',
    '฿' || greatest(coalesce(nullif(v_held, 0), t.total) - t.coupon_amount, 0) || ' จาก "' || t.title || '" คืนเข้ากระเป๋าของคุณ', '/tasks/' || t.id);
end $$;

/* ================================================================== */
/* 3. งานไม่ปิดเองตามเวลา · ไม่จ่ายใน 15 นาที → กลับขึ้นบอร์ด               */
/* ================================================================== */
create or replace function public._open_no_expiry() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'open' then new.expires_at := null; end if;
  return new;
end $$;
create trigger tasks_open_no_expiry before insert or update of status, expires_at on public.tasks
  for each row execute function public._open_no_expiry();
update public.tasks set expires_at = null where status = 'open' and expires_at is not null;

alter table public.runner_changes drop constraint if exists runner_changes_reason_check;
alter table public.runner_changes add constraint runner_changes_reason_check
  check (reason in ('emergency', 'busy', 'requester_asked', 'unsafe', 'other', 'replaced', 'unpaid'));

-- แก้เนื้อฟังก์ชันเดิมทีละจุด (ตรวจว่าเจอข้อความเดิมก่อนแทน)
-- ตัด \r ทุกฝั่ง: วางไฟล์ผ่าน clipboard ของ Windows จะได้บรรทัดแบบ CRLF
create or replace function pg_temp.patch(p_fn regprocedure, p_old text, p_new text)
returns void language plpgsql as $$
declare
  d text := replace(pg_get_functiondef(p_fn), E'\r', '');
  o text := replace(p_old, E'\r', '');
  n text := replace(p_new, E'\r', '');
begin
  if position(o in d) = 0 then raise exception 'patch: not found in %: %', p_fn, left(o, 80); end if;
  execute replace(d, o, n);
end $$;

select pg_temp.patch('public._runner_left(text,text,text,text)',
  $o$  perform _system_message(t.thread_id, case when p_by = 'ant'$o$,
  $n$  perform _system_message(t.thread_id, case when p_reason = 'unpaid'
    then 'ผู้ฝากยังไม่ได้ชำระเงินภายใน 15 นาที · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว' when p_by = 'ant'$n$);
select pg_temp.patch('public._runner_left(text,text,text,text)',
  $o$    case when p_by = 'ant' then 'คนรับงานถอนตัว งานกลับขึ้นบอร์ดแล้ว' else 'เปลี่ยนคนรับงานแล้ว' end,$o$,
  $n$    case when p_reason = 'unpaid' then 'ไม่ได้ชำระเงินภายใน 15 นาที งานกลับขึ้นบอร์ดแล้ว'
         when p_by = 'ant' then 'คนรับงานถอนตัว งานกลับขึ้นบอร์ดแล้ว' else 'เปลี่ยนคนรับงานแล้ว' end,$n$);
select pg_temp.patch('public._runner_left(text,text,text,text)',
  $o$    perform _notify(v_ant, 'คนฝากเปลี่ยนคนรับงาน', '"' || t.title || '" ไม่ต้องทำต่อแล้ว', '/ant/jobs');$o$,
  $n$    if p_reason = 'unpaid' then
      perform _notify(v_ant, 'งานกลับขึ้นบอร์ดแล้ว', '"' || t.title || '" — ผู้ฝากไม่ได้จ่ายภายใน 15 นาที', '/ant');
    else
      perform _notify(v_ant, 'คนฝากเปลี่ยนคนรับงาน', '"' || t.title || '" ไม่ต้องทำต่อแล้ว', '/ant/jobs');
    end if;$n$);

select pg_temp.patch('public._sweep_expired()',
  $o$begin
  for r in
    select id, requester_id, title, listing_id from tasks$o$,
  $n$begin
  -- รับงานแล้วคนฝากไม่จ่ายใน 15 นาที → งานกลับขึ้นบอร์ด (ไม่รวมฟรีแลนซ์ คำขอ ออเดอร์ร้านนักศึกษา และตลาด)
  for r in
    select t.id from tasks t
    where t.status = 'awaiting_payment' and t.ant_id is not null and t.kind not in ('freelance', 'market')
      and t.request_id is null and t.listing_id is null
      and not exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null)
      and coalesce((select max(e.at) from task_events e where e.task_id = t.id and e.status = 'awaiting_payment'), t.updated_at)
          < now() - interval '15 minutes'
    for update of t skip locked
  loop
    perform _runner_left(r.id, 'requester', 'unpaid', null);
    v_changed := true;
  end loop;

  for r in
    select id, requester_id, title, listing_id from tasks$n$);

/* ================================================================== */
/* 4. ค่าหิ้วขั้นต่ำ ฿10 · ตลาดไม่ติดจอง · ยกเลิกเองได้เฉพาะก่อนจ่าย          */
/* ================================================================== */
select pg_temp.patch('public.create_task(uuid,text,text,jsonb,jsonb,jsonb,integer,text,integer,text,jsonb,jsonb,jsonb,jsonb,integer,text,jsonb)',
  $o$if not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;$o$,
  $n$if not v_open and v_fee not between 10 and 500 then raise exception 'ค่าหิ้วขั้นต่ำ ฿10'; end if;$n$);
select pg_temp.patch('public.create_task(uuid,text,text,jsonb,jsonb,jsonb,integer,text,integer,text,jsonb,jsonb,jsonb,jsonb,integer,text,jsonb)',
  $o$    update listings set status = 'reserved' where id = v_listing.id;  -- ติดจองทันทีที่โพสต์ (D-050)$o$,
  $n$    -- frontend2: สั่งแล้วสินค้าไม่ติดจอง (คนอื่นสั่งต่อได้จนผู้ขายปิดขาย)$n$);
select pg_temp.patch('public.update_task(uuid,text,text,integer,text)',
  $o$if not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;$o$,
  $n$if not v_open and v_fee not between 10 and 500 then raise exception 'ค่าหิ้วขั้นต่ำ ฿10'; end if;$n$);
select pg_temp.patch('public.repost_task(uuid,text)',
  $o$    update listings set status = 'reserved' where id = v_listing.id;$o$,
  $n$    null; -- frontend2: ตลาดไม่ติดจอง$n$);

select pg_temp.patch('public.cancel_task(uuid,text)',
  $o$  if t.status not in ('open','awaiting_payment','paid') then
    raise exception 'คนรับงานเริ่มงานแล้ว ยกเลิกไม่ได้ — ใช้ “มีปัญหากับงานนี้” หรือ SOS';$o$,
  $n$  if t.status not in ('open','awaiting_payment') then
    raise exception 'จ่ายเงินแล้ว ยกเลิกเองไม่ได้ — ทักแชทบอกคนรับงานให้กดยกเลิกให้ · ถ้าจ่ายเงินแล้วระบบคืนเงินให้ทันทีที่ยกเลิก';$n$);
select pg_temp.patch('public.cancel_task(uuid,text)',
  $o$  perform _system_message(t.thread_id, 'คนฝากยกเลิกงานนี้แล้ว');
  perform _notify(t.ant_id, 'คนฝากยกเลิกงาน', '"' || t.title || '" ถูกยกเลิกแล้ว', '/ant/jobs/' || t.id);$o$,
  $n$  perform _system_message(t.thread_id, 'คนฝากยกเลิกงานนี้แล้ว (ยังไม่ได้จ่ายเงิน ไม่มีการตัดเงิน)');
  perform _notify(t.ant_id, 'งานถูกยกเลิก', t.title || ' — ผู้ฝากยกเลิกก่อนชำระเงิน', '/ant/jobs');$n$);

/* ---------------- ตะกร้า: หลายสถานที่ + ค่าหิ้วขั้นต่ำตามจำนวนชิ้น ---------------- */
do $cart$
declare d text := replace(pg_get_functiondef('public.checkout_cart(uuid,text,integer)'::regprocedure), E'\r', '');
  parts text[][] := array[
    array[$o$checkout_cart(p_actor uuid, p_note text DEFAULT NULL::text, p_fee integer DEFAULT NULL::integer)$o$,
          $n$checkout_cart(p_actor uuid, p_note text DEFAULT NULL::text, p_fee integer DEFAULT NULL::integer, p_mode text DEFAULT 'together'::text)$n$],
    array[$o$  v_thread text; v_summary text; v_names text[]; v_multi boolean; v_title text; v_pickup text;$o$,
          $n$  v_thread text; v_summary text; v_names text[]; v_multi boolean; v_title text; v_pickup text;
  v_places integer; v_qty integer; v_min integer; v_group record; v_first text; v_sub text; v_orig jsonb;$n$],
    array[$o$  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;$o$,
          $n$  if char_length(coalesce(p_note, '')) > 400 then raise exception 'หมายเหตุยาวเกิน 400 ตัวอักษร'; end if;
  -- หลายสถานที่ (คนละศูนย์อาหาร): split = แยกงานละสถานที่ · together = งานเดียว ค่าหิ้ว × จำนวนสถานที่ (frontend2)
  if coalesce(p_mode, 'together') not in ('together', 'split') then raise exception 'เลือกวิธีส่ง'; end if;
  select count(distinct _store_group(st)) into v_places
  from jsonb_array_elements(c.lines) l join menu_items mi on mi.id = l->>'itemId' join stores st on st.id = mi.store_id;
  v_places := greatest(coalesce(v_places, 1), 1);
  if p_mode = 'split' and v_places > 1 then
    v_orig := c.lines;
    for v_group in
      select (array_agg(st.id order by x.o))[1] as store_id, jsonb_agg(x.l order by x.o) as lines
      from jsonb_array_elements(v_orig) with ordinality as x(l, o)
      join menu_items mi on mi.id = x.l->>'itemId' join stores st on st.id = mi.store_id
      group by _store_group(st) order by min(x.o)
    loop
      update carts set store_id = v_group.store_id, lines = v_group.lines, round_id = null where user_id = p_actor;
      v_sub := checkout_cart(p_actor, p_note, p_fee, 'together');
      v_first := coalesce(v_first, v_sub);
    end loop;
    return v_first;
  end if;$n$],
    array[$o$  v_fee := case when v_shop_pickup or v_open then 0 when r.id is not null then r.fee_share else coalesce(p_fee, s.fee) end;
  if not v_shop_pickup and r.id is null and not v_open and v_fee not between 5 and 500 then raise exception 'ค่าหิ้วต้องอยู่ระหว่าง ฿5–500'; end if;$o$,
          $n$  if not v_shop_pickup and r.id is null and not v_open then
    select coalesce(sum((l->>'qty')::integer), 0) into v_qty from jsonb_array_elements(c.lines) l;
    v_min := case when v_qty >= 6 then 20 when v_qty >= 4 then 15 else 10 end;
    if coalesce(p_fee, s.fee) < v_min then raise exception 'ค่าหิ้วขั้นต่ำ ฿% (ของ % ชิ้น)', v_min, v_qty; end if;
    if coalesce(p_fee, s.fee) not between 10 and 500 then raise exception 'ค่าหิ้วขั้นต่ำ ฿10'; end if;
  end if;
  v_fee := case when v_shop_pickup or v_open then 0 when r.id is not null then r.fee_share
    else greatest(coalesce(p_fee, s.fee) * v_places, case when v_places > 1 then 20 else 0 end) end;$n$],
    array[$o$  v_title := case when v_multi then cardinality(v_names) || ' ร้าน · ' ||$o$,
          $n$  v_title := case when v_multi and v_places > 1 then cardinality(v_names) || ' ร้าน · ' || v_places || ' สถานที่'
    when v_multi then cardinality(v_names) || ' ร้าน · ' ||$n$]];
  i integer;
begin
  for i in 1 .. array_length(parts, 1) loop
    if position(replace(parts[i][1], E'\r', '') in d) = 0 then raise exception 'checkout_cart patch % not found', i; end if;
    d := replace(d, replace(parts[i][1], E'\r', ''), replace(parts[i][2], E'\r', ''));
  end loop;
  drop function public.checkout_cart(uuid, text, integer);
  execute d;
end $cart$;

/* ================================================================== */
/* 5. ใบเสร็จค่าของ · คนรับงานยกเลิกให้ · ร้านพร้อมให้รับ · ฟรีแลนซ์ขอเลื่อน  */
/* ================================================================== */
-- งานที่คนรับงานสำรองจ่ายค่าของ → ต้องส่งใบเสร็จก่อนแจ้งส่งของ (ตรงกับ needsReceipt() ใน mock)
create or replace function public._needs_receipt(t tasks) returns boolean
language sql stable security definer set search_path = public as $$
  select t.receipt is null and t.items_total > 0 and t.kind in ('custom', 'parcel', 'gift') and t.listing_id is null
     and not exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null)
$$;

select pg_temp.patch('public.deliver_job(uuid,text,text,text)',
  $o$  if t.status <> 'in_progress' then raise exception 'เริ่มทำงานก่อนจึงแจ้งส่งของได้'; end if;$o$,
  $n$  if t.status <> 'in_progress' then raise exception 'เริ่มทำงานก่อนจึงแจ้งส่งของได้'; end if;
  if _needs_receipt(t) then raise exception 'ส่งรูปใบเสร็จค่าของก่อนแจ้งส่งของ'; end if;$n$);

create or replace function public.submit_receipt(p_actor uuid, p_task text, p_photo text, p_amount integer)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_photo text; v_budget integer; v_refund integer;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status <> 'in_progress' then raise exception 'ส่งใบเสร็จได้ระหว่างทำงานเท่านั้น (หลังกดเริ่มงาน)'; end if;
  if not _needs_receipt(t) then raise exception 'งานนี้ไม่มีค่าของที่ต้องส่งใบเสร็จ'; end if;
  v_photo := _own_storage_file('handoff', t.id, p_photo, 'แนบรูปใบเสร็จก่อน');
  if v_photo is null then raise exception 'แนบรูปใบเสร็จก่อน'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'ใส่ยอดตามใบเสร็จ (จำนวนเต็มบาท)'; end if;
  if p_amount > t.items_total then raise exception 'ยอดเกินงบค่าของ ฿% — ทักแชทตกลงกับคนฝากก่อน', t.items_total; end if;
  v_budget := t.items_total;
  v_refund := v_budget - p_amount;
  update tasks set items_total = p_amount, updated_at = now(),
    receipt = jsonb_build_object('photo', v_photo, 'amount', p_amount, 'budget', v_budget, 'refund', v_refund, 'at', now())
  where id = t.id;
  -- เงินพักกลางลดตามยอดจริง · ส่วนต่างคืนคนฝาก (จ่ายจากกระเป๋า → คืนเข้ากระเป๋า)
  update wallet_entries set amount = p_amount + t.fee where task_id = t.id and kind = 'hold' and milestone is null;
  if v_refund > 0 then
    if t.paid_with = 'credit' then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนส่วนต่างค่าของ “' || t.title || '” (DEMO)', v_refund, t.id);
    end if;
    perform _notify(t.requester_id, 'คืนส่วนต่างค่าของแล้ว (DEMO)',
      '฿' || v_refund || ' จาก “' || t.title || '” คืนเข้ากระเป๋า Waddle ของคุณ', '/tasks/' || t.id);
  end if;
  perform _system_message(t.thread_id, 'คนรับงานส่งใบเสร็จแล้ว · ค่าของจริง ฿' || p_amount || ' (งบ ฿' || v_budget || ')'
    || case when v_refund > 0 then ' · ระบบคืนส่วนต่าง ฿' || v_refund || ' ให้คนฝาก' else '' end
    || ' · ยอดที่จ่ายจริงรวมค่าหิ้ว ฿' || (p_amount + t.fee));
end $$;

create or replace function public.runner_cancel_job(p_actor uuid, p_task text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_paid boolean; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ยกเลิกได้เฉพาะงานที่คุณรับไว้'; end if;
  if t.status not in ('awaiting_payment', 'paid', 'in_progress') then
    raise exception 'ส่งของไปแล้ว ยกเลิกไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก';
  end if;
  if char_length(coalesce(v_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
  v_paid := t.status in ('paid', 'in_progress');
  update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
    closed_reason = 'คนรับงานยกเลิกตามที่คนฝากขอ' || coalesce(': ' || v_note, '') || case when v_paid then ' · คืนเงินเต็มจำนวน (DEMO)' else '' end
  where id = t.id;
  perform _event(t.id, 'cancelled');
  if v_paid then perform _refund_holds(t.id); end if;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';
  if t.request_id is not null then update service_requests set status = 'removed' where id = t.request_id; end if;
  perform _system_message(t.thread_id, _user_name(p_actor) || ' กดยกเลิกงานนี้ตามที่คนฝากขอ'
    || case when v_paid then ' · ระบบคืนเงินเต็มจำนวนให้คนฝาก' else '' end);
  perform _notify(t.requester_id, 'คนรับงานยกเลิกงานให้แล้ว',
    '"' || t.title || '"' || case when v_paid then ' · คืนเงินแล้ว (DEMO)' else '' end, '/tasks/' || t.id);
end $$;

create or replace function public.mark_order_ready(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor or not exists (select 1 from stores st where st.id = t.store_id and st.owner_id is not null) then
    raise exception 'แจ้งพร้อมให้รับได้เฉพาะออเดอร์ของร้านคุณ';
  end if;
  if t.status <> 'in_progress' then raise exception 'เริ่มเตรียมของก่อน แล้วค่อยแจ้งพร้อมให้รับ'; end if;
  update tasks set ready_at = now(), updated_at = now() where id = t.id;
  perform _system_message(t.thread_id, 'ร้านเตรียมของเสร็จแล้ว พร้อมให้รับที่ ' || coalesce(nullif(t.dropoff_label, ''), 'จุดนัดรับของร้าน'));
  perform _notify(t.requester_id, 'ของพร้อมให้รับแล้ว',
    '"' || t.title || '" รับได้ที่ ' || coalesce(nullif(t.dropoff_label, ''), 'จุดนัดรับของร้าน'), '/tasks/' || t.id);
end $$;

create or replace function public.extend_freelance_deadline(p_actor uuid, p_task text, p_days integer, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor or t.kind <> 'freelance' or t.freelance is null then
    raise exception 'ขอเลื่อนได้เฉพาะงานฟรีแลนซ์ที่คุณรับ';
  end if;
  if t.status not in ('paid', 'in_progress') then raise exception 'ขอเลื่อนได้ก่อนส่งงาน'; end if;
  if p_days is null or p_days not between 1 and 14 then raise exception 'เลื่อนได้ครั้งละ 1–14 วัน'; end if;
  if char_length(v_reason) < 4 then raise exception 'บอกเหตุผลสั้น ๆ ที่ขอเลื่อน'; end if;
  if char_length(v_reason) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  update tasks set freelance = jsonb_set(freelance, '{days}', to_jsonb(coalesce((freelance->>'days')::integer, 0) + p_days)),
    updated_at = now() where id = t.id;
  perform _system_message(t.thread_id, _user_name(p_actor) || ' ขอเลื่อนกำหนดส่ง +' || p_days || ' วัน · เหตุผล: ' || v_reason);
  perform _notify(t.requester_id, 'ฟรีแลนซ์ขอเลื่อนกำหนดส่ง', '"' || t.title || '" +' || p_days || ' วัน', '/tasks/' || t.id);
end $$;

/* ================================================================== */
/* 6. ถอนรายได้เข้ากระเป๋า · สินค้า · กิจกรรม · ผลงานฟรีแลนซ์               */
/* ================================================================== */
select pg_temp.patch('public.withdraw_earnings(uuid,text,integer,text)',
  $o$  returning * into p;$o$,
  $n$  returning * into p;
  -- โอนเข้ากระเป๋า Waddle = เอารายได้ไปใช้จ่ายในแอปต่อ (ไม่ผ่านธนาคาร)
  if v_bank = 'WADDLE_WALLET' then
    insert into credit_entries (user_id, label, amount) values (p_actor, 'โอนจากรายได้เข้ากระเป๋า Waddle', p_amount);
  end if;$n$);

-- รูปที่อัปโหลดขึ้น bucket banners (public) · _own_public_image = ต้องอยู่ในโฟลเดอร์ของผู้ใช้คนนั้น
create or replace function public._public_image(p_url text, p_owner uuid default null) returns text
language plpgsql stable security definer set search_path = public as $$
declare v text := nullif(btrim(coalesce(p_url, '')), ''); v_path text;
begin
  if v is null then return null; end if;
  if char_length(v) > 500 or v !~ '^https://[^/]+/storage/v1/object/public/banners/' then return null; end if;
  v_path := substring(v from '/storage/v1/object/public/banners/(.*)$');
  if position('..' in v_path) > 0 or (p_owner is not null and split_part(v_path, '/', 1) <> p_owner::text) then return null; end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'banners' and o.name = v_path) then return null; end if;
  return v;
end $$;

create or replace function public._own_public_image(p_user uuid, p_url text) returns text
language sql stable security definer set search_path = public as $$ select _public_image(p_url, p_user) $$;

drop function if exists public.add_product(uuid, text, text, integer, integer, text);
create or replace function public.add_product(p_actor uuid, p_name text, p_description text, p_price integer, p_stock integer,
  p_allergens text default null, p_photo text default null, p_section text default null,
  p_option_group text default null, p_options text[] default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  s stores;
  v_name text := btrim(coalesce(p_name, ''));
  v_section text := left(nullif(btrim(coalesce(p_section, '')), ''), 40);
  v_opts text[];
  v_groups jsonb := '[]'::jsonb;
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
  if s.homemade and coalesce(btrim(coalesce(p_allergens, s.allergens)), '') = '' then raise exception 'ระบุส่วนผสมที่อาจแพ้'; end if;
  -- ตัวเลือกให้ลูกค้าเลือก 1 อย่าง (ขนาด/รส) อย่างน้อย 2 ตัวเลือก · สูงสุด 8
  select array_agg(left(x, 30)) into v_opts
  from (select btrim(x) x from unnest(coalesce(p_options, '{}')) x where btrim(x) <> '' limit 8) o;
  if cardinality(v_opts) >= 2 then
    v_groups := jsonb_build_array(jsonb_build_object('id', gen_id('og'),
      'name', coalesce(left(nullif(btrim(coalesce(p_option_group, '')), ''), 30), 'ตัวเลือก'), 'required', true, 'max', 1,
      'options', (select jsonb_agg(jsonb_build_object('id', gen_id('op'), 'name', o, 'price', 0)) from unnest(v_opts) o)));
  end if;
  insert into menu_items (id, store_id, name, description, price, section, art, option_groups, stock, allergens, sold_count, photo)
  values (gen_id('p'), s.id, v_name, btrim(coalesce(p_description, '')), p_price, coalesce(v_section, 'สินค้า'), s.category, v_groups,
          p_stock, coalesce(nullif(btrim(coalesce(p_allergens, '')), ''), s.allergens), 0, _own_public_image(p_actor, p_photo))
  returning id into v_id;
  perform _notify_followers(p_actor, v_name, '/food/' || s.id || '/' || v_id);
  return v_id;
end $$;

alter table public.activities
  add column poster text,
  add column deadline timestamptz,
  add column team_size integer check (team_size between 1 and 20),
  add column prize text check (char_length(prize) <= 120),
  add column days integer check (days between 1 and 30),
  add column link text check (char_length(link) <= 300),
  add column level text check (level in ('all', 'beginner', 'mid', 'pro')),
  add column subject text check (char_length(subject) <= 80),
  add column bring text check (char_length(bring) <= 200);

drop function if exists public.create_activity(uuid, text, text, timestamptz, text, integer, text);
create or replace function public.create_activity(p_actor uuid, p_title text, p_category text, p_start_at timestamptz, p_place text,
  p_capacity integer, p_description text default '', p_extra jsonb default null)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_id text; v_title text := btrim(coalesce(p_title, '')); v_place text := btrim(coalesce(p_place, ''));
  e jsonb := coalesce(p_extra, '{}'::jsonb);
  v_link text := nullif(btrim(coalesce(e->>'link', '')), '');
  v_level text := nullif(e->>'level', '');
  v_deadline timestamptz;
begin
  perform _require(p_actor, 'request');
  if char_length(v_title) < 2 or char_length(v_title) > 80 then raise exception 'ตั้งชื่อกิจกรรม 2–80 ตัวอักษร'; end if;
  if p_category is null or p_category not in ('camp','competition','sport','exercise','study_buddy') then
    raise exception 'เลือกประเภทกิจกรรม';
  end if;
  if p_start_at is null or p_start_at < now() - interval '5 minutes' then raise exception 'เลือกวันเวลาที่ยังไม่ผ่านไป'; end if;
  if v_place = '' then raise exception 'ระบุสถานที่'; end if;
  if p_capacity is null or p_capacity not between 2 and 50 then raise exception 'จำนวนคน 2–50 คน'; end if;
  if char_length(coalesce(p_description, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  if v_link is not null and v_link !~* '^https?://' then raise exception 'ลิงก์ต้องขึ้นต้นด้วย http:// หรือ https://'; end if;
  if v_level is not null and v_level not in ('all', 'beginner', 'mid', 'pro') then v_level := null; end if;
  begin v_deadline := nullif(e->>'deadline', '')::timestamptz; exception when others then v_deadline := null; end;
  insert into activities (host_id, title, category, start_at, place, capacity, description,
                          poster, deadline, team_size, prize, days, link, level, subject, bring)
  values (p_actor, v_title, p_category, p_start_at, v_place, p_capacity, btrim(coalesce(p_description, '')),
          _own_public_image(p_actor, e->>'poster'), v_deadline,
          case when (e->>'teamSize') ~ '^\d+$' and (e->>'teamSize')::integer between 1 and 20 then (e->>'teamSize')::integer end,
          left(nullif(btrim(coalesce(e->>'prize', '')), ''), 120),
          case when (e->>'days') ~ '^\d+$' and (e->>'days')::integer between 1 and 30 then (e->>'days')::integer end,
          left(v_link, 300), v_level,
          left(nullif(btrim(coalesce(e->>'subject', '')), ''), 80), left(nullif(btrim(coalesce(e->>'bring', '')), ''), 200))
  returning id into v_id;
  insert into activity_participants (activity_id, user_id) values (v_id, p_actor);
  return v_id;
end $$;

-- ผลงานฟรีแลนซ์: สูงสุด 20 ชิ้น · มีรูปอย่างเดียวได้ · บอกชื่อลูกค้า (client) · รูปที่อัปโหลดเอง (bucket banners)
select pg_temp.patch('public._gig_input(jsonb)',
  $o$      continue when btrim(coalesce(v_item->>'title', '')) = '';
      exit when jsonb_array_length(v_portfolio) = 6;$o$,
  $n$      continue when btrim(coalesce(v_item->>'title', '')) = '' and coalesce(v_item->>'photo', '') = '';
      exit when jsonb_array_length(v_portfolio) = 20;$n$);
select pg_temp.patch('public._gig_input(jsonb)',
  $o$        'caption', left(btrim(coalesce(v_item->>'caption', '')), 120),$o$,
  $n$        'caption', left(btrim(coalesce(v_item->>'caption', '')), 200),
        'client', left(nullif(btrim(coalesce(v_item->>'client', '')), ''), 60),$n$);
select pg_temp.patch('public._gig_input(jsonb)',
  $o$        'photo', case when (v_item->>'photo') like '/freelance/%' then v_item->>'photo' end,$o$,
  $n$        'photo', case when (v_item->>'photo') like '/freelance/%' then v_item->>'photo'
                      else _public_image(v_item->>'photo') end,$n$);

-- ห้องออเดอร์ตลาด: เรียกคนส่งว่า "คนรับงาน" ตาม frontend2
select pg_temp.patch('public._ensure_order_group(text,uuid)',
  $o$    perform _system_message(v_thread, _user_name(p_ant) || ' (ไรเดอร์) เข้าห้องออเดอร์แล้ว');$o$,
  $n$    perform _system_message(v_thread, _user_name(p_ant) || ' (คนรับงาน) เข้าห้องออเดอร์แล้ว');$n$);
select pg_temp.patch('public._ensure_order_group(text,uuid)',
  $o$    || ' (ไรเดอร์) — ไว้ตามเรื่องออเดอร์ร่วมกัน$o$,
  $n$    || ' (คนรับงาน) — ไว้ตามเรื่องออเดอร์ร่วมกัน$n$);

/* ================================================================== */
/* 7. task_view (สร้างใหม่: คูปอง · ยอดจ่ายจริง · พร้อมให้รับ · ใบเสร็จ)       */
/* ================================================================== */
create view public.task_view with (security_invoker = true) as
select
  t.id, t.kind, t.title, t.status, t.created_at, t.updated_at,
  t.requester_id, t.ant_id, t.store_id, t.listing_id, t.round_id,
  t.pickup_label, t.pickup_point_id, t.dropoff_label, t.dropoff_point_id,
  p.dropoff_detail,
  t.items_total, t.fee, t.total, t.handoff_photo, t.expires_at, t.closed_reason,
  coalesce(p.contact_phone, '') as contact_phone,
  t.note, t.eta_min, t.thread_id, t.request_id, t.offer_id,
  t.laundry, t.library, t.parcel, t.gift,
  coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'name', i.name, 'qty', i.qty, 'price', i.price, 'detail', i.detail)) order by i.position)
    from public.task_items i where i.task_id = t.id), '[]'::jsonb) as items,
  coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at) order by e.at, e.id)
    from public.task_events e where e.task_id = t.id), '[]'::jsonb) as timeline,
  (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'antId', c.ant_id, 'at', c.at, 'by', c.by, 'reason', c.reason, 'note', c.note)) order by c.at)
    from public.runner_changes c where c.task_id = t.id) as runner_history,
  (select jsonb_build_object('id', r.id, 'taskId', r.task_id, 'fromId', r.from_id, 'toId', r.to_id,
      'rating', r.rating, 'comment', r.comment, 'at', r.at)
    from public.reviews r where r.task_id = t.id and r.from_id = t.requester_id) as review,
  (select jsonb_strip_nulls(jsonb_build_object('reason', d.reason, 'detail', d.detail, 'openedAt', d.opened_at,
      'openedBy', d.opened_by, 'resolution', d.resolution, 'resolvedAt', d.resolved_at))
    from public.disputes d where d.task_id = t.id) as dispute,
  t.open_price, t.was_open_price, t.suggested_fee, t.request_category, t.print, t.edited_at,
  t.handoff, t.auto_release_at, t.auto_released,
  (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'antId', b.ant_id, 'fee', b.fee, 'message', b.message, 'at', b.at, 'status', b.status)) order by b.at)
    from public.task_bids b where b.task_id = t.id) as bids,
  t.freelance,
  -- frontend2
  t.coupon_label, t.coupon_amount, t.payable, t.ready_at, t.receipt
from public.tasks t
left join public.task_private p on p.task_id = t.id;
revoke all on public.task_view from anon, authenticated;
grant select on public.task_view to authenticated, service_role;

/* ================================================================== */
/* สิทธิ์: เรียกผ่าน /api/rpc (service role) เท่านั้น                        */
/* ================================================================== */
revoke all on function
  public.pay_task(uuid, text, text, text), public.get_rewards(uuid), public.check_in(uuid), public.watch_ad(uuid),
  public.claim_quest(uuid, text), public.redeem_coupon(uuid, text), public.list_my_coupons(uuid),
  public.submit_receipt(uuid, text, text, integer), public.runner_cancel_job(uuid, text, text), public.mark_order_ready(uuid, text),
  public.extend_freelance_deadline(uuid, text, integer, text), public.add_product(uuid, text, text, integer, integer, text, text, text, text, text[]),
  public.create_activity(uuid, text, text, timestamptz, text, integer, text, jsonb), public.checkout_cart(uuid, text, integer, text),
  public._coins(uuid), public._quest_progress(uuid, text), public._checkin_streak(uuid), public._coupon_value(public.user_coupons, public.tasks),
  public._needs_receipt(public.tasks), public._own_public_image(uuid, text), public._public_image(text, uuid), public._coupon_json(public.user_coupons)
  from public, anon, authenticated;
grant execute on function
  public.pay_task(uuid, text, text, text), public.get_rewards(uuid), public.check_in(uuid), public.watch_ad(uuid),
  public.claim_quest(uuid, text), public.redeem_coupon(uuid, text), public.list_my_coupons(uuid),
  public.submit_receipt(uuid, text, text, integer), public.runner_cancel_job(uuid, text, text), public.mark_order_ready(uuid, text),
  public.extend_freelance_deadline(uuid, text, integer, text), public.add_product(uuid, text, text, integer, integer, text, text, text, text, text[]),
  public.create_activity(uuid, text, text, timestamptz, text, integer, text, jsonb), public.checkout_cart(uuid, text, integer, text)
  to service_role;

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(regprocedure, text, text);
