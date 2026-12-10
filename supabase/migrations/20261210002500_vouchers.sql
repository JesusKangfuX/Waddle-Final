-- คูปองส่วนลด (voucher) — backend รอหน้า UI ของ frontend
--
-- กติกา (D-120)
--   • ใช้คูปองตอนชำระเงิน (pay_task) · 1 งาน ใช้ได้ 1 ใบ · คิดส่วนลดจากยอดรวม (ค่าของ + ค่าหิ้ว/ค่าจ้าง)
--   • Waddle ออกส่วนลดให้: คนฝากจ่าย total − ส่วนลด · เงินพักกลางและเงินที่คนรับงาน/ร้านได้ยังเท่า total เหมือนเดิม
--   • ได้คูปองมา 2 ทาง: กด "เก็บ" ใบที่แสดงในรายการ (listed) หรือกรอกโค้ด (ใบที่ไม่แสดง) · กรอกโค้ดตอนจ่ายได้เลยไม่ต้องเก็บก่อน
--   • คืนเงินเต็มก้อน (ยกเลิก/เปลี่ยนคนรับงานก่อนโอน) → คืนเฉพาะที่จ่ายจริง และคืนสิทธิ์คูปอง (ยังต้องไม่หมดอายุถึงจะใช้ได้อีก)
--     คืนบางส่วน (ฟรีแลนซ์โอนไปบางงวดแล้ว) → คืน ยอดที่เหลือ − ส่วนลด · คูปองถือว่าใช้ไปแล้ว
--
-- RPC (เรียกผ่าน /api/rpc เหมือนตัวอื่น · p_actor ใส่ให้เองฝั่งเซิร์ฟเวอร์)
--   list_vouchers(p_task?)        รายการคูปองของฉัน + ใบที่กดเก็บได้ · ส่ง p_task มาจะได้ส่วนลด/เหตุผลที่ใช้ไม่ได้ของงานนั้นด้วย
--   claim_voucher(p_code)         เก็บคูปอง (กดเก็บ หรือกรอกโค้ด) — กดซ้ำได้ ไม่ error
--   quote_voucher(p_task, p_code) คำนวณส่วนลดก่อนกดจ่าย · ใช้ไม่ได้ → error พร้อมเหตุผลภาษาไทย
--   pay_task(p_task, p_method, p_voucher)  เพิ่ม p_voucher = โค้ด (ไม่ส่ง = จ่ายเต็มเหมือนเดิม)

/* ---------------- ตาราง ---------------- */
create table public.vouchers (
  id text primary key default public.gen_id('vc'),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,24}$'),
  title text not null check (char_length(title) between 1 and 80),
  description text check (char_length(description) <= 300),
  discount_type text not null check (discount_type in ('fixed', 'percent')),
  amount integer not null check (amount > 0),
  max_discount integer check (max_discount > 0),
  min_spend integer not null default 0 check (min_spend >= 0),
  kinds text[] check (kinds is null or kinds <@ array['food','parcel','gift','laundry','library','market','custom','freelance']),
  listed boolean not null default true,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  total_limit integer check (total_limit > 0),
  per_user_limit integer not null default 1 check (per_user_limit between 1 and 99),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (discount_type <> 'percent' or amount <= 100),
  check (ends_at is null or ends_at > starts_at)
);
comment on column public.vouchers.kinds is 'null = ใช้ได้ทุกบริการ';
comment on column public.vouchers.listed is 'true = แสดงในรายการให้กดเก็บ · false = ต้องรู้โค้ด';

create table public.user_vouchers (
  user_id uuid not null references public.profiles(id) on delete cascade,
  voucher_id text not null references public.vouchers(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, voucher_id)
);

create table public.voucher_redemptions (
  id text primary key default public.gen_id('vr'),
  voucher_id text not null references public.vouchers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id text not null references public.tasks(id) on delete cascade,
  discount integer not null check (discount > 0),
  status text not null default 'used' check (status in ('used', 'returned')),
  at timestamptz not null default now(),
  returned_at timestamptz
);
create unique index voucher_one_per_task on public.voucher_redemptions (task_id) where status = 'used';
create index voucher_redemptions_by_voucher on public.voucher_redemptions (voucher_id, user_id) where status = 'used';

-- อ่าน/เขียนผ่าน RPC เท่านั้น
alter table public.vouchers enable row level security;
alter table public.user_vouchers enable row level security;
alter table public.voucher_redemptions enable row level security;
revoke all on public.vouchers, public.user_vouchers, public.voucher_redemptions from anon, authenticated;

alter table public.tasks
  add column voucher_id text references public.vouchers(id) on delete set null,
  add column voucher_code text,
  add column voucher_discount integer not null default 0 check (voucher_discount >= 0),
  add column payable integer generated always as (greatest(items_total + fee - voucher_discount, 0)) stored;
comment on column public.tasks.payable is 'ยอดที่คนฝากจ่ายจริง = total − ส่วนลดคูปอง';

/* ---------------- task_view: เพิ่มคูปอง (ต่อท้ายคอลัมน์เดิม) ---------------- */
create or replace view public.task_view with (security_invoker = true) as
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
  -- v2
  t.open_price, t.was_open_price, t.suggested_fee, t.request_category, t.print, t.edited_at,
  t.handoff, t.auto_release_at, t.auto_released,
  (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'antId', b.ant_id, 'fee', b.fee, 'message', b.message, 'at', b.at, 'status', b.status)) order by b.at)
    from public.task_bids b where b.task_id = t.id) as bids,
  -- ฟรีแลนซ์ (migration 20261210001200)
  t.freelance,
  -- คูปอง (migration 20261210002500) · คนรับงานเห็นแค่ว่ามีส่วนลด ไม่กระทบเงินที่ได้
  t.voucher_id, t.voucher_code, t.voucher_discount, t.payable,
  (select v.title from public.vouchers v where v.id = t.voucher_id) as voucher_title
from public.tasks t
left join public.task_private p on p.task_id = t.id;

/* ---------------- คำนวณส่วนลด ---------------- */
create or replace function public._voucher_kinds_label(p_kinds text[])
returns text language sql immutable set search_path = public as $$
  select string_agg(case k
      when 'food' then 'สั่งอาหาร' when 'parcel' then 'ส่งพัสดุ' when 'gift' then 'ฝากของให้เพื่อน'
      when 'laundry' then 'ซักผ้า' when 'library' then 'จองที่นั่งห้องสมุด' when 'market' then 'ส่งของจากตลาด'
      when 'custom' then 'ฝากอื่น ๆ' when 'freelance' then 'จ้างฟรีแลนซ์' else k end, ' · ' order by ord)
  from unnest(p_kinds) with ordinality as x(k, ord)
$$;

-- ส่วนลดของคูปองใบนี้สำหรับผู้ใช้ (และงาน ถ้าส่งมา) · ใช้ไม่ได้ → discount = 0 พร้อม reason
create or replace function public._voucher_quote(p_actor uuid, v vouchers, t tasks, out discount integer, out reason text)
language plpgsql stable security definer set search_path = public as $$
declare v_used integer; v_all integer;
begin
  discount := 0;
  if not v.active then reason := 'คูปองนี้ปิดใช้แล้ว'; return; end if;
  if now() < v.starts_at then
    reason := 'คูปองนี้ใช้ได้ตั้งแต่ ' || to_char(v.starts_at at time zone 'Asia/Bangkok', 'DD/MM HH24:MI') || ' น.'; return;
  end if;
  if v.ends_at is not null and now() >= v.ends_at then reason := 'คูปองนี้หมดอายุแล้ว'; return; end if;
  select count(*) into v_used from voucher_redemptions r
  where r.voucher_id = v.id and r.user_id = p_actor and r.status = 'used' and r.task_id is distinct from t.id;
  if v_used >= v.per_user_limit then reason := 'คุณใช้คูปองนี้ครบสิทธิ์แล้ว'; return; end if;
  if v.total_limit is not null then
    select count(*) into v_all from voucher_redemptions r
    where r.voucher_id = v.id and r.status = 'used' and r.task_id is distinct from t.id;
    if v_all >= v.total_limit then reason := 'คูปองนี้ถูกใช้ครบจำนวนแล้ว'; return; end if;
  end if;
  if t.id is null then return; end if;
  if v.kinds is not null and not (t.kind = any(v.kinds)) then
    reason := 'คูปองนี้ใช้กับ ' || _voucher_kinds_label(v.kinds) || ' เท่านั้น'; return;
  end if;
  if t.total < v.min_spend then
    reason := 'ยอดขั้นต่ำ ฿' || v.min_spend || ' (ยอดนี้ ฿' || t.total || ')'; return;
  end if;
  discount := case when v.discount_type = 'fixed' then v.amount else floor(t.total * v.amount / 100.0)::integer end;
  if v.max_discount is not null then discount := least(discount, v.max_discount); end if;
  discount := least(discount, t.total);
  if discount <= 0 then discount := 0; reason := 'ยอดนี้ใช้คูปองไม่ได้'; end if;
end $$;

-- ข้อมูลคูปอง 1 ใบในรูปที่หน้าจอใช้ (camelCase เหมือน type Voucher ใน lib/data/types.ts)
create or replace function public._voucher_json(p_actor uuid, v vouchers, t tasks)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q record; v_claimed boolean; v_used integer; v_all integer; v_state text;
begin
  select exists (select 1 from user_vouchers u where u.user_id = p_actor and u.voucher_id = v.id) into v_claimed;
  select count(*) filter (where r.user_id = p_actor), count(*) into v_used, v_all
  from voucher_redemptions r where r.voucher_id = v.id and r.status = 'used';
  v_state := case
    when v.ends_at is not null and now() >= v.ends_at or not v.active then 'expired'
    when v_used >= v.per_user_limit then 'used'
    when v.total_limit is not null and v_all >= v.total_limit then 'sold_out'
    when now() < v.starts_at then 'upcoming'
    when not v_claimed then 'claimable'
    else 'ready' end;
  q := _voucher_quote(p_actor, v, t);
  return jsonb_strip_nulls(jsonb_build_object(
    'id', v.id, 'code', v.code, 'title', v.title, 'description', v.description,
    'discountType', v.discount_type, 'amount', v.amount, 'maxDiscount', v.max_discount, 'minSpend', v.min_spend,
    'kinds', to_jsonb(v.kinds), 'startsAt', v.starts_at, 'endsAt', v.ends_at,
    'claimed', v_claimed, 'usedCount', v_used, 'perUserLimit', v.per_user_limit,
    'remaining', case when v.total_limit is not null then greatest(v.total_limit - v_all, 0) end,
    'state', v_state,
    'discount', case when t.id is not null then q.discount end,
    'usable', case when t.id is not null then q.reason is null end,
    'reason', case when t.id is not null then q.reason end));
end $$;

create or replace function public._voucher_by_code(p_code text, p_lock boolean default false)
returns vouchers language plpgsql security definer set search_path = public as $$
declare v vouchers; v_code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g'));
begin
  if v_code = '' then raise exception 'กรอกโค้ดคูปองก่อน'; end if;
  if p_lock then select * into v from vouchers where code = v_code for update;
  else select * into v from vouchers where code = v_code; end if;
  if not found or not v.active then raise exception 'ไม่พบโค้ด % — ตรวจตัวสะกดอีกครั้ง', v_code; end if;
  return v;
end $$;

-- งานของฉันที่รอจ่าย (ใช้คิดส่วนลด)
create or replace function public._voucher_task(p_actor uuid, p_task text)
returns tasks language plpgsql stable security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task;
  if not found or t.requester_id <> p_actor then raise exception 'ไม่พบรายการที่ต้องชำระ'; end if;
  return t;
end $$;

/* ---------------- RPC ---------------- */
create or replace function public.list_vouchers(p_actor uuid, p_task text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t tasks; v_out jsonb;
begin
  perform _require(p_actor);
  if p_task is not null then t := _voucher_task(p_actor, p_task); end if;
  select coalesce(jsonb_agg(x.j order by x.rank, x.ends_at nulls last, x.created_at desc), '[]'::jsonb) into v_out
  from (
    select _voucher_json(p_actor, v, t) as j, v.ends_at, v.created_at,
      case _voucher_json(p_actor, v, t)->>'state' when 'ready' then 0 when 'claimable' then 1 when 'upcoming' then 2 else 3 end as rank
    from vouchers v
    where exists (select 1 from user_vouchers u where u.user_id = p_actor and u.voucher_id = v.id)
          -- ใบที่ยังไม่เก็บ: แสดงเฉพาะใบ listed ที่ยังใช้ได้
       or (v.listed and v.active and (v.ends_at is null or v.ends_at > now())
           and (v.total_limit is null or (select count(*) from voucher_redemptions r where r.voucher_id = v.id and r.status = 'used') < v.total_limit))
  ) x
  -- ใบที่หมดอายุ/ใช้ครบแล้ว ซ่อนเมื่อถามพร้อมงาน (หน้าเลือกคูปองตอนจ่าย)
  where p_task is null or x.j->>'state' in ('ready', 'claimable', 'upcoming');
  return v_out;
end $$;

create or replace function public.claim_voucher(p_actor uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v vouchers;
begin
  perform _require(p_actor);
  v := _voucher_by_code(p_code);
  if v.ends_at is not null and now() >= v.ends_at then raise exception 'คูปองนี้หมดอายุแล้ว'; end if;
  insert into user_vouchers (user_id, voucher_id) values (p_actor, v.id) on conflict do nothing;
  return _voucher_json(p_actor, v, null::tasks);
end $$;

create or replace function public.quote_voucher(p_actor uuid, p_task text, p_code text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t tasks; v vouchers; q record;
begin
  perform _require(p_actor);
  t := _voucher_task(p_actor, p_task);
  if t.status <> 'awaiting_payment' then raise exception 'ใช้คูปองได้ตอนชำระเงินเท่านั้น'; end if;
  v := _voucher_by_code(p_code);
  q := _voucher_quote(p_actor, v, t);
  if q.reason is not null then raise exception '%', q.reason; end if;
  return jsonb_build_object('voucherId', v.id, 'code', v.code, 'title', v.title,
    'discount', q.discount, 'total', t.total, 'payable', t.total - q.discount);
end $$;

/* ---------------- ชำระเงิน + คูปอง ---------------- */
drop function if exists public.pay_task(uuid, text, text);
create or replace function public.pay_task(p_actor uuid, p_task text, p_method text default 'demo', p_voucher text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v vouchers; q record; v_method text := coalesce(p_method, 'demo'); v_pay integer; v_off integer := 0;
begin
  perform _require(p_actor);
  if v_method not in ('credit', 'demo') then raise exception 'ช่องทางชำระไม่ถูกต้อง'; end if;
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ชำระได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'awaiting_payment' or t.ant_id is null then raise exception 'ชำระได้หลังมีคนรับงานแล้วเท่านั้น'; end if;
  if nullif(trim(coalesce(p_voucher, '')), '') is not null then
    v := _voucher_by_code(p_voucher, true);  -- ล็อกคูปอง กันใช้เกินจำนวนพร้อมกัน
    q := _voucher_quote(p_actor, v, t);
    if q.reason is not null then raise exception '%', q.reason; end if;
    v_off := q.discount;
    insert into user_vouchers (user_id, voucher_id) values (p_actor, v.id) on conflict do nothing;
    insert into voucher_redemptions (voucher_id, user_id, task_id, discount) values (v.id, p_actor, t.id, v_off);
    update tasks set voucher_id = v.id, voucher_code = v.code, voucher_discount = v_off where id = t.id;
  end if;
  v_pay := t.total - v_off;
  if v_method = 'credit' then
    perform pg_advisory_xact_lock(hashtext('credit:' || p_actor::text));
    if _credit_balance(p_actor) < v_pay then raise exception 'เงินในกระเป๋า Waddle ไม่พอ — เติมเงินที่หน้าแรก'; end if;
    if v_pay > 0 then
      insert into credit_entries (user_id, label, amount, task_id)
      values (p_actor, 'จ่าย “' || t.title || '” (DEMO)' || case when v_off > 0 then ' · คูปอง ' || v.code || ' ลด ฿' || v_off else '' end, -v_pay, t.id);
    end if;
  end if;
  update tasks set paid_with = v_method where id = t.id;
  perform _set_status(t.id, 'paid');
  perform _hold_funds(t.id);
  perform _system_message(t.thread_id,
    case when v_off > 0
      then 'คนฝากชำระ ฿' || v_pay || case when v_method = 'credit' then ' จากกระเป๋า Waddle' else '' end
        || ' (DEMO) แล้ว · ใช้คูปองลด ฿' || v_off || ' (Waddle ออกให้) · เงินพักกลาง ฿' || t.total || ' เริ่มงานได้เลย'
      when v_method = 'credit'
      then 'คนฝากชำระ ฿' || t.total || ' จากกระเป๋า Waddle (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย'
      else 'คนฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย' end);
  perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
end $$;
revoke all on function public.pay_task(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.pay_task(uuid, text, text, text) to service_role;

/* ---------------- คืนเงิน: คืนเฉพาะที่จ่ายจริง + คืนสิทธิ์คูปอง ---------------- */
create or replace function public._credit_refund_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare t tasks; v_back integer;
begin
  if new.kind = 'refund' and old.kind = 'hold' and new.amount > 0 then
    select * into t from tasks where id = new.task_id;
    v_back := greatest(new.amount - coalesce(t.voucher_discount, 0), 0);
    if t.paid_with = 'credit' and v_back > 0 then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนเงิน “' || t.title || '” (DEMO)', v_back, t.id);
    end if;
    -- คืนเต็มก้อน (ยังไม่โอนให้ใครเลย) → คืนสิทธิ์คูปอง · งานกลับไปจ่ายใหม่ได้โดยไม่มีส่วนลดค้าง
    if t.voucher_id is not null and new.amount >= t.total then
      update voucher_redemptions set status = 'returned', returned_at = now() where task_id = t.id and status = 'used';
      update tasks set voucher_id = null, voucher_code = null, voucher_discount = 0 where id = t.id;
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
    '฿' || greatest(coalesce(nullif(v_held, 0), t.total) - t.voucher_discount, 0) || ' จาก "' || t.title || '" คืนเข้ากระเป๋าของคุณ'
      || case when t.voucher_id is not null and coalesce(v_held, 0) >= t.total then ' · คืนคูปอง ' || t.voucher_code || ' ให้ใช้ใหม่ได้' else '' end,
    '/tasks/' || t.id);
end $$;

/* ---------------- สิทธิ์ ---------------- */
revoke all on function public.list_vouchers(uuid, text), public.claim_voucher(uuid, text), public.quote_voucher(uuid, text, text),
  public._voucher_quote(uuid, vouchers, tasks), public._voucher_json(uuid, vouchers, tasks), public._voucher_by_code(text, boolean),
  public._voucher_task(uuid, text), public._voucher_kinds_label(text[])
  from public, anon, authenticated;
grant execute on function public.list_vouchers(uuid, text), public.claim_voucher(uuid, text), public.quote_voucher(uuid, text, text)
  to service_role;
