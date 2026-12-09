-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 4: ส่งใบเสนอราคา + ตอบรับ/ปฏิเสธ (ชีต Freelance แถว 9–10)
-- ยอมรับใบเสนอราคา = สร้างงาน kind 'freelance' (รอชำระ) ในระบบงานหลัก · คนรับงาน = ฟรีแลนซ์ · ห้องสอบถามกลายเป็นห้องของงาน
-- กติกาเดียวกับ sendQuote / acceptQuote / declineQuote ใน lib/data/mock/index.ts

/* ---------- งานฟรีแลนซ์ในตารางงาน ---------- */
alter table public.tasks drop constraint if exists tasks_kind_check;
alter table public.tasks add constraint tasks_kind_check
  check (kind in ('food','parcel','gift','laundry','library','market','custom','freelance'));
-- ราคางานฟรีแลนซ์สูงกว่าของฝากซื้อ (฿50–100,000)
alter table public.task_items drop constraint if exists task_items_price_check;
alter table public.task_items add constraint task_items_price_check check (price >= 0 and price <= 100000);
-- รายละเอียดงานจ้าง (type FreelanceMeta): gigId, mode, place, when, quoteId, brief, days, revisionsTotal/Left, deliveries, revisionNotes, milestones
alter table public.tasks add column if not exists freelance jsonb;

/* ---------- ใบเสนอราคา ---------- */
create table if not exists public.quotes (
  id text primary key default public.gen_id('q'),
  thread_id text not null references public.chat_threads(id) on delete cascade,
  gig_id text references public.gigs(id) on delete set null,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  scope text not null default '' check (char_length(scope) <= 2000),
  price integer not null check (price between 50 and 100000),
  days integer not null check (days between 1 and 60),
  revisions integer not null default 0 check (revisions between 0 and 99),
  milestones jsonb,                     -- [{title, percent}] (ไม่มี = งวดเดียว)
  meet_at timestamptz,
  meet_place text check (char_length(meet_place) <= 200),
  status text not null default 'active' check (status in ('active','superseded','accepted','declined')),
  decline_reason text check (char_length(decline_reason) <= 120),
  task_id text references public.tasks(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists quotes_thread_idx on public.quotes (thread_id);
create index if not exists quotes_gig_idx on public.quotes (gig_id);
create index if not exists quotes_seller_idx on public.quotes (seller_id);
create index if not exists quotes_buyer_idx on public.quotes (buyer_id);
create index if not exists quotes_task_idx on public.quotes (task_id);

alter table public.messages add column if not exists quote_id text references public.quotes(id) on delete set null;
create index if not exists messages_quote_idx on public.messages (quote_id) where quote_id is not null;

alter table public.quotes enable row level security;
create policy quotes_read on public.quotes for select
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin((select auth.uid())));
revoke all on public.quotes from anon, authenticated;
grant select on public.quotes to authenticated;

/* ---------- task_view + freelance (ต่อท้าย) ---------- */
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
  t.freelance
from public.tasks t
left join public.task_private p on p.task_id = t.id;

/* ---------- ส่งใบเสนอราคา (ฟรีแลนซ์ เจ้าของบริการในห้องสอบถาม) ---------- */
create or replace function public.send_quote(p_actor uuid, p_thread text, p_input jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  th chat_threads; g gigs; v_buyer uuid; v_id text; v_text text;
  v_price numeric := (p_input->>'price')::numeric;
  v_days numeric := (p_input->>'days')::numeric;
  v_rev numeric := coalesce((p_input->>'revisions')::numeric, 0);
  v_title text := left(btrim(coalesce(p_input->>'title', '')), 80);
  v_scope text := btrim(coalesce(p_input->>'scope', ''));
  v_meet_at timestamptz := nullif(p_input->>'meetAt', '')::timestamptz;
  v_meet_place text := nullif(left(btrim(coalesce(p_input->>'meetPlace', '')), 200), '');
  v_ms jsonb := case when jsonb_typeof(p_input->'milestones') = 'array' and jsonb_array_length(p_input->'milestones') > 1 then p_input->'milestones' end;
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  select * into th from chat_threads where id = p_thread;
  if th.gig_id is null or th.task_id is not null then raise exception 'ส่งใบเสนอราคาได้เฉพาะห้องสอบถามบริการ'; end if;
  select * into g from gigs where id = th.gig_id;
  if g.owner_id <> p_actor then raise exception 'ส่งใบเสนอราคาได้เฉพาะเจ้าของบริการ'; end if;
  if v_price is null or round(v_price) not between 50 and 100000 then raise exception 'ราคาต้องอยู่ระหว่าง ฿50–100,000'; end if;
  -- ไม่ต่ำกว่าราคาเริ่มต้นที่ประกาศไว้ (D-094) — ไม่มีเพดาน
  if round(v_price) < g.min_price then raise exception 'ราคาต้องไม่ต่ำกว่าราคาเริ่มต้นของบริการ ฿%', to_char(g.min_price, 'FM999,999'); end if;
  if v_days is null or v_days not between 1 and 60 then raise exception 'ระยะเวลาส่งงาน 1–60 วัน'; end if;
  if g.mode = 'onsite' and (v_meet_at is null or v_meet_place is null) then raise exception 'งานนัดเจอ: ใส่วันเวลาและสถานที่นัดในใบเสนอราคา'; end if;
  if v_meet_at is not null and v_meet_at < now() then raise exception 'วันเวลานัดต้องเป็นเวลาข้างหน้า'; end if;
  if char_length(v_scope) > 2000 then raise exception 'ขอบเขตงานยาวเกิน 2,000 ตัวอักษร'; end if;
  if v_ms is not null and (
    jsonb_array_length(v_ms) > 6
    or (select sum((x->>'percent')::numeric) from jsonb_array_elements(v_ms) x) <> 100
    or exists (select 1 from jsonb_array_elements(v_ms) x where btrim(coalesce(x->>'title', '')) = '' or (x->>'percent')::numeric <= 0)
  ) then raise exception 'แบ่งงวด: ตั้งชื่อทุกงวด และรวมกันต้องได้ 100%%'; end if;
  select user_id into v_buyer from thread_members where thread_id = p_thread and user_id <> p_actor limit 1;
  if v_buyer is null then raise exception 'ห้องนี้ไม่มีผู้จ้าง'; end if;
  if is_blocked_between(p_actor, v_buyer) then raise exception 'ส่งใบเสนอราคาไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;

  update quotes set status = 'superseded' where thread_id = p_thread and status = 'active';
  insert into quotes (thread_id, gig_id, seller_id, buyer_id, title, scope, price, days, revisions, milestones, meet_at, meet_place)
  values (p_thread, g.id, p_actor, v_buyer, coalesce(nullif(v_title, ''), left(g.title, 80)), v_scope, round(v_price)::int, round(v_days)::int,
          greatest(0, round(v_rev))::int,
          (select jsonb_agg(jsonb_build_object('title', left(btrim(x->>'title'), 60), 'percent', (x->>'percent')::numeric)) from jsonb_array_elements(v_ms) x),
          v_meet_at, case when v_meet_at is not null then v_meet_place end)
  returning id into v_id;
  v_text := 'ใบเสนอราคา ฿' || to_char(round(v_price), 'FM999,999') || ' · ส่งใน ' || round(v_days)::int || ' วัน';
  insert into messages (thread_id, sender_id, text, quote_id) values (p_thread, p_actor, v_text, v_id);
  update chat_threads set last_message = v_text, last_at = clock_timestamp() where id = p_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = p_thread and user_id = p_actor;
  perform _notify(v_buyer, 'ได้รับใบเสนอราคา', _user_name(p_actor) || ' เสนอ ฿' || to_char(round(v_price), 'FM999,999') || ' · ' || g.title, '/chat/' || p_thread, 'task');
  return v_id;
end $$;

/* ---------- ผู้จ้างยอมรับ → งานฟรีแลนซ์ (รอชำระ) ---------- */
create or replace function public.accept_quote(p_actor uuid, p_quote text)
returns text language plpgsql security definer set search_path = public as $$
declare
  q quotes; g gigs; r quote_requests; v_task text; v_brief text; v_asked text; v_mode text; v_place text; v_when text;
  v_label text; v_ms jsonb; v_used int := 0; v_n int; v_i int := 0; v_amt int; m jsonb;
begin
  perform _require(p_actor, 'request');
  select * into q from quotes where id = p_quote for update;
  if not found then raise exception 'ไม่พบใบเสนอราคานี้'; end if;
  if q.buyer_id <> p_actor then raise exception 'ยอมรับได้เฉพาะใบเสนอราคาที่ส่งถึงคุณ'; end if;
  if q.status <> 'active' then raise exception 'ใบเสนอราคานี้ใช้ไม่ได้แล้ว'; end if;
  if is_blocked_between(p_actor, q.seller_id) then raise exception 'ยอมรับไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  select * into g from gigs where id = q.gig_id;

  -- รายละเอียดที่ลูกค้าขอ + ขอบเขตตามใบเสนอราคา (เหมือน briefWithRequest)
  select * into r from quote_requests where thread_id = q.thread_id order by created_at desc limit 1;
  if found then
    select nullif(concat_ws(' · ', (select string_agg((a->>'q') || ': ' || (a->>'a'), ' · ') from jsonb_array_elements(coalesce(r.answers, '[]'::jsonb)) a),
                            nullif(r.detail, '')), '') into v_asked;
  end if;
  v_brief := case when v_asked is not null then 'สิ่งที่ขอ: ' || v_asked || ' — ขอบเขตตามใบเสนอราคา: ' || q.scope else q.scope end;

  -- นัดเจอหรือออนไลน์ (เหมือน meetFields)
  if q.meet_at is not null or g.mode = 'onsite' then
    v_mode := 'onsite';
    v_place := coalesce(q.meet_place, g.area);
    v_when := case when q.meet_at is not null
      then to_char(q.meet_at at time zone 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI') || ' น.' else 'นัดวันเวลาในแชท' end;
    v_label := 'นัดเจอ · ' || coalesce(nullif(v_place, ''), 'ตกลงกันในแชท');
  else
    v_mode := 'online';
    v_label := 'ทำงานออนไลน์ · ส่งงานในแอป';
  end if;

  -- งวดเงินจริง (เหมือน toMilestones: งวดสุดท้ายได้เศษที่เหลือ)
  if q.milestones is not null and jsonb_array_length(q.milestones) > 1 then
    v_n := jsonb_array_length(q.milestones);
    v_ms := '[]'::jsonb;
    for m in select x from jsonb_array_elements(q.milestones) x loop
      v_i := v_i + 1;
      v_amt := case when v_i = v_n then q.price - v_used else round(q.price * (m->>'percent')::numeric / 100)::int end;
      v_used := v_used + v_amt;
      v_ms := v_ms || jsonb_build_object('title', m->>'title', 'amount', v_amt, 'status', 'todo');
    end loop;
  end if;

  insert into tasks (kind, title, status, requester_id, ant_id, pickup_label, dropoff_label, items_total, fee, note, thread_id, freelance)
  values ('freelance', left(q.title, 120), 'awaiting_payment', q.buyer_id, q.seller_id, v_label, v_label, q.price, 0, left(v_brief, 400), q.thread_id,
          jsonb_strip_nulls(jsonb_build_object(
            'gigId', q.gig_id, 'mode', v_mode, 'place', case when v_mode = 'onsite' then v_place end, 'when', v_when, 'quoteId', q.id,
            'brief', v_brief, 'days', q.days, 'revisionsTotal', q.revisions, 'revisionsLeft', q.revisions,
            'deliveries', '[]'::jsonb, 'revisionNotes', '[]'::jsonb, 'milestones', v_ms)))
  returning id into v_task;
  insert into task_items (task_id, position, name, qty, price, detail)
  values (v_task, 1, left(q.title || ' · ตามใบเสนอราคา', 80), 1, q.price, 'ส่งงานใน ' || q.days || ' วัน · ขอแก้ได้ไม่จำกัด');
  insert into task_private (task_id, contact_phone) values (v_task, coalesce((select phone from accounts where user_id = q.buyer_id), ''));
  perform _event(v_task, 'awaiting_payment');

  update quotes set status = 'accepted', task_id = v_task where id = q.id;
  update chat_threads set task_id = v_task where id = q.thread_id;
  perform _system_message(q.thread_id, 'ยอมรับใบเสนอราคา ฿' || to_char(q.price, 'FM999,999') || ' แล้ว · ชำระ (DEMO) เพื่อให้ฟรีแลนซ์เริ่มงาน ระบบถือเงินไว้จนคุณกด “อนุมัติงาน”');
  perform _notify(q.seller_id, 'ลูกค้ายอมรับใบเสนอราคา', '“' || q.title || '” · รอลูกค้าชำระ (DEMO) แล้วเริ่มงานได้', '/ant/jobs/' || v_task, 'task');
  return v_task;
end $$;

create or replace function public.decline_quote(p_actor uuid, p_quote text, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare q quotes; v_why text := nullif(left(btrim(coalesce(p_reason, '')), 120), '');
begin
  perform _require(p_actor);
  select * into q from quotes where id = p_quote for update;
  if not found or q.status <> 'active' then return; end if;
  if q.buyer_id <> p_actor then raise exception 'ปฏิเสธได้เฉพาะใบเสนอราคาที่ส่งถึงคุณ'; end if;
  update quotes set status = 'declined', decline_reason = v_why where id = q.id;
  perform _system_message(q.thread_id, 'ผู้จ้างปฏิเสธใบเสนอราคา ฿' || to_char(q.price, 'FM999,999')
    || case when v_why is not null then ' · เหตุผล: ' || v_why else '' end || ' · ฟรีแลนซ์ส่งใบใหม่ได้');
  perform _notify(q.seller_id, 'ลูกค้าปฏิเสธใบเสนอราคา', '“' || q.title || '”' || case when v_why is not null then ' · ' || v_why else '' end, '/chat/' || q.thread_id, 'task');
end $$;

revoke execute on function public.send_quote(uuid, text, jsonb), public.accept_quote(uuid, text), public.decline_quote(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.send_quote(uuid, text, jsonb), public.accept_quote(uuid, text), public.decline_quote(uuid, text, text)
  to service_role;
