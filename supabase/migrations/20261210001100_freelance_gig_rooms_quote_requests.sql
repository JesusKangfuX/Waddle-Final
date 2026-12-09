-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 3: ทักถามก่อนจ้าง + ขอใบเสนอราคา (ชีต Freelance แถว 7–8)
-- ห้องสอบถามบริการ = ห้องแชทจริง (chat_threads.gig_id) · คำขอใบเสนอราคาเป็นแถวใน quote_requests และการ์ดในแชท (messages.quote_request_id)
-- กติกาเดียวกับ openGigThread / requestQuote ใน lib/data/mock/index.ts · ไม่มีข้อความตอบอัตโนมัติจากฟรีแลนซ์ (ฐานจริง = คนจริงตอบเอง)

alter table public.chat_threads add column if not exists gig_id text references public.gigs(id) on delete set null;
create index if not exists chat_threads_gig_idx on public.chat_threads (gig_id) where gig_id is not null;

create table if not exists public.quote_requests (
  id text primary key default public.gen_id('qr'),
  thread_id text not null references public.chat_threads(id) on delete cascade,
  gig_id text not null references public.gigs(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb,                       -- [{q, a}] คำตอบจากคำถามกดเลือกตามหมวด
  detail text not null default '' check (char_length(detail) <= 2000),
  due_days integer not null check (due_days between 1 and 60),
  budget integer check (budget between 1 and 100000),
  mode text not null check (mode in ('online','onsite')),
  place text check (char_length(place) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists quote_requests_thread_idx on public.quote_requests (thread_id);
create index if not exists quote_requests_gig_idx on public.quote_requests (gig_id);
create index if not exists quote_requests_buyer_idx on public.quote_requests (buyer_id);
create index if not exists quote_requests_seller_idx on public.quote_requests (seller_id);

alter table public.messages add column if not exists quote_request_id text references public.quote_requests(id) on delete set null;
create index if not exists messages_quote_request_idx on public.messages (quote_request_id) where quote_request_id is not null;

-- เห็นเฉพาะผู้จ้างกับฟรีแลนซ์ของคำขอนั้น (และแอดมิน)
alter table public.quote_requests enable row level security;
create policy quote_requests_read on public.quote_requests for select
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()) or public.is_admin((select auth.uid())));
revoke all on public.quote_requests from anon, authenticated;
grant select on public.quote_requests to authenticated;

-- thread_view + gig_id (ต่อท้าย คอลัมน์เดิมไม่เปลี่ยน)
create or replace view public.thread_view with (security_invoker = true) as
select
  th.id, th.task_id, th.listing_id, th.request_id, th.lost_found_id, th.title,
  th.last_message, th.last_at, th.created_at,
  (select array_agg(m.user_id order by m.user_id) from public.thread_members m where m.thread_id = th.id) as participant_ids,
  (select count(*)::int from public.messages msg
    join public.thread_members me on me.thread_id = msg.thread_id and me.user_id = auth.uid()
    where msg.thread_id = th.id and msg.at > me.last_read_at
      and (msg.sender_id is null or msg.sender_id <> auth.uid())) as unread,
  th.activity_id,
  th.is_group,
  th.gig_id
from public.chat_threads th;

/* ---------- ห้องสอบถามบริการ ---------- */

-- หา/เปิดห้องสอบถามระหว่างผู้จ้างกับเจ้าของบริการ (ห้องเดียวต่อคนต่อบริการ ก่อนมีงาน)
create or replace function public._gig_room(p_buyer uuid, g gigs)
returns text language plpgsql security definer set search_path = public as $$
declare v_thread text;
begin
  select th.id into v_thread from chat_threads th
  join thread_members m on m.thread_id = th.id and m.user_id = p_buyer
  where th.gig_id = g.id and th.task_id is null
  order by th.created_at limit 1;
  if v_thread is not null then return v_thread; end if;
  insert into chat_threads (gig_id, title) values (g.id, g.title) returning id into v_thread;
  insert into thread_members (thread_id, user_id) values (v_thread, p_buyer), (v_thread, g.owner_id) on conflict do nothing;
  perform _system_message(v_thread, 'ห้องคุยรายละเอียด · ยังไม่มีการเก็บเงิน · ฟรีแลนซ์ส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) คุณกดยอมรับหรือปฏิเสธได้');
  return v_thread;
end $$;

-- บริการที่ผู้จ้างทักได้ (มีอยู่จริง ไม่ใช่ของตัวเอง ไม่ได้บล็อกกัน)
create or replace function public._gig_for_buyer(p_actor uuid, p_gig text)
returns gigs language plpgsql security definer set search_path = public as $$
declare g gigs;
begin
  select * into g from gigs where id = p_gig;
  if not found then raise exception 'ไม่พบบริการนี้'; end if;
  if g.owner_id = p_actor then raise exception 'นี่คือบริการของคุณเอง'; end if;
  if is_blocked_between(p_actor, g.owner_id) then raise exception 'ทักบริการนี้ไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  return g;
end $$;

-- ทักถามก่อนจ้าง → คืน id ห้องแชท (ห้องเดิมถ้ามีแล้ว)
create or replace function public.open_gig_thread(p_actor uuid, p_gig text, p_opener text default null)
returns text language plpgsql security definer set search_path = public as $$
declare g gigs; v_thread text; v_new boolean; v_body text := btrim(coalesce(p_opener, ''));
begin
  perform _require(p_actor, 'request');
  g := _gig_for_buyer(p_actor, p_gig);
  if char_length(v_body) > 2000 then raise exception 'ข้อความยาวเกิน 2,000 ตัวอักษร'; end if;
  v_new := not exists (
    select 1 from chat_threads th join thread_members m on m.thread_id = th.id and m.user_id = p_actor
    where th.gig_id = g.id and th.task_id is null);
  v_thread := _gig_room(p_actor, g);
  if not v_new then return v_thread; end if;
  if v_body <> '' then
    perform _push_message(v_thread, p_actor, v_body);
    perform _notify_chat(p_actor, v_thread, v_body);
  else
    perform _notify(g.owner_id, 'มีคนทักถามบริการ', _user_name(p_actor) || ' ทักถาม “' || g.title || '”', '/chat/' || v_thread, 'task');
  end if;
  update thread_members set last_read_at = clock_timestamp() where thread_id = v_thread and user_id = p_actor;
  return v_thread;
end $$;

-- ขอใบเสนอราคาพร้อมรายละเอียด → คืน id ห้องแชท
create or replace function public.request_quote(p_actor uuid, p_gig text, p_input jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  g gigs; v_thread text; v_id text; v_text text;
  v_detail text := btrim(coalesce(p_input->>'detail', ''));
  v_due numeric := (p_input->>'dueDays')::numeric;
  v_budget numeric := nullif(p_input->>'budget', '')::numeric;
  v_mode text;
  v_place text;
  v_answers jsonb;
begin
  perform _require(p_actor, 'request');
  g := _gig_for_buyer(p_actor, p_gig);
  -- คำตอบที่ตอบจริง ({q, a} ที่ a ไม่ว่าง)
  select jsonb_agg(jsonb_build_object('q', left(btrim(coalesce(x->>'q', '')), 200), 'a', left(btrim(x->>'a'), 300)))
    into v_answers
  from jsonb_array_elements(case when jsonb_typeof(p_input->'answers') = 'array' then p_input->'answers' else '[]'::jsonb end) x
  where btrim(coalesce(x->>'a', '')) <> '';
  if char_length(v_detail) < 10 and coalesce(jsonb_array_length(v_answers), 0) < 2 then
    raise exception 'เล่ารายละเอียดงานอย่างน้อย 10 ตัวอักษร (หรือตอบคำถามด้านบน 2 ข้อ) ฟรีแลนซ์จะได้ประเมินราคาได้';
  end if;
  if char_length(v_detail) > 2000 then raise exception 'รายละเอียดยาวเกิน 2,000 ตัวอักษร'; end if;
  if v_due is null or v_due not between 1 and 60 then raise exception 'อยากได้ภายใน 1–60 วัน'; end if;
  if v_budget is not null and round(v_budget) not between 1 and 100000 then raise exception 'งบที่มี ฿1–100,000'; end if;
  v_mode := case when g.mode = 'both' then case when p_input->>'mode' = 'onsite' then 'onsite' else 'online' end else g.mode end;
  v_place := case when v_mode = 'onsite' then nullif(left(btrim(coalesce(p_input->>'place', '')), 200), '') end;

  v_thread := _gig_room(p_actor, g);
  insert into quote_requests (thread_id, gig_id, buyer_id, seller_id, answers, detail, due_days, budget, mode, place)
  values (v_thread, g.id, p_actor, g.owner_id, v_answers, v_detail, round(v_due)::int, round(v_budget)::int, v_mode, v_place)
  returning id into v_id;
  v_text := 'ขอใบเสนอราคา · อยากได้ภายใน ' || round(v_due)::int || ' วัน'
    || case when v_budget is not null then ' · งบ ฿' || to_char(round(v_budget), 'FM999,999') else '' end;
  insert into messages (thread_id, sender_id, text, quote_request_id) values (v_thread, p_actor, v_text, v_id);
  update chat_threads set last_message = v_text, last_at = clock_timestamp() where id = v_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = v_thread and user_id = p_actor;
  perform _notify(g.owner_id, 'มีคำขอใบเสนอราคา', _user_name(p_actor) || ' ขอใบเสนอราคา “' || g.title || '”', '/chat/' || v_thread, 'task');
  return v_thread;
end $$;

revoke execute on function public._gig_room(uuid, gigs), public._gig_for_buyer(uuid, text), public.open_gig_thread(uuid, text, text),
  public.request_quote(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public._gig_room(uuid, gigs), public._gig_for_buyer(uuid, text), public.open_gig_thread(uuid, text, text),
  public.request_quote(uuid, text, jsonb) to service_role;
