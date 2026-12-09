-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 7: โพสต์หาฟรีแลนซ์ · บอร์ดงาน · ส่งข้อเสนอ · เลือกฟรีแลนซ์ (ชีต Freelance แถว 11–14)
-- กติกาเดียวกับ createJobPost / updateJobPost / closeJobPost / deleteJobPost / sendProposal / withdrawProposal / acceptProposal ใน mock
-- ฐานจริงไม่มีข้อเสนออัตโนมัติจากฟรีแลนซ์ตัวอย่าง (mock สร้างให้ 3 รายทันที) — ฟรีแลนซ์จริงส่งเอง

create table if not exists public.job_posts (
  id text primary key default public.gen_id('jp'),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('web','design','photo','writing','tutor','cad','it','event','other')),
  custom_type text check (char_length(custom_type) <= 30),
  mode text not null check (mode in ('online','onsite')),
  place text check (char_length(place) <= 200),
  meet_at timestamptz,
  title text not null check (char_length(title) between 6 and 80),
  detail text not null default '' check (char_length(detail) <= 2000),
  references_text text check (char_length(references_text) <= 1000),
  answers jsonb,
  budget_range text not null default 'unsure' check (budget_range in ('unsure','lt1k','1k3k','3k10k','gt10k')),
  fixed_price integer check (fixed_price between 100 and 100000),
  due_days integer not null check (due_days between 1 and 60),
  status text not null default 'open' check (status in ('open','hired','closed')),
  task_id text references public.tasks(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  expires_at timestamptz not null default now() + interval '7 days'
);
create index if not exists job_posts_requester_idx on public.job_posts (requester_id);
create index if not exists job_posts_open_idx on public.job_posts (created_at desc) where status = 'open';
create index if not exists job_posts_task_idx on public.job_posts (task_id);

create table if not exists public.proposals (
  id text primary key default public.gen_id('pp'),
  job_id text not null references public.job_posts(id) on delete cascade,
  freelancer_id uuid not null references public.profiles(id) on delete cascade,
  price integer not null check (price between 100 and 100000),
  days integer not null check (days between 1 and 60),
  scope text[] not null default '{}',
  revisions integer not null default 0 check (revisions between 0 and 99),
  milestones jsonb,
  message text not null default '' check (char_length(message) <= 1000),
  gig_id text references public.gigs(id) on delete set null,
  quick boolean not null default false,
  status text not null default 'active' check (status in ('active','accepted','declined','closed')),
  created_at timestamptz not null default now()
);
create index if not exists proposals_job_idx on public.proposals (job_id);
create index if not exists proposals_freelancer_idx on public.proposals (freelancer_id);
create index if not exists proposals_gig_idx on public.proposals (gig_id);
create unique index if not exists proposals_one_active on public.proposals (job_id, freelancer_id) where status = 'active';

-- ผู้โพสต์เห็นข้อเสนอทุกอันในโพสต์ของตัวเอง (ฟังก์ชันนี้ข้าม RLS ของ job_posts เพื่อไม่ให้ policy วนกัน)
create or replace function public.owns_job_post(p_job text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from job_posts where id = p_job and requester_id = (select auth.uid()))
$$;
create or replace function public.has_proposal_on(p_job text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from proposals where job_id = p_job and freelancer_id = (select auth.uid()))
$$;

alter table public.job_posts enable row level security;
create policy job_posts_read on public.job_posts for select to authenticated
  using (status = 'open' or requester_id = (select auth.uid()) or public.has_proposal_on(id) or public.is_admin((select auth.uid())));
alter table public.proposals enable row level security;
create policy proposals_read on public.proposals for select to authenticated
  using (freelancer_id = (select auth.uid()) or public.owns_job_post(job_id) or public.is_admin((select auth.uid())));
revoke all on public.job_posts, public.proposals from anon, authenticated;
grant select on public.job_posts, public.proposals to authenticated;

/* ---------- ตรวจข้อมูลโพสต์ (เหมือน jobPostFields + fixedPriceOf) ---------- */
create or replace function public._job_post_input(p jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  v_title text := btrim(coalesce(p->>'title', ''));
  v_detail text := btrim(coalesce(p->>'detail', ''));
  v_cat text := p->>'category';
  v_mode text := case when p->>'mode' = 'onsite' then 'onsite' else 'online' end;
  v_place text := nullif(left(btrim(coalesce(p->>'place', '')), 200), '');
  v_meet timestamptz := case when p->>'mode' = 'onsite' then nullif(p->>'meetAt', '')::timestamptz end;
  v_custom text := regexp_replace(btrim(coalesce(p->>'customType', '')), '\s+', ' ', 'g');
  v_refs text := nullif(left(btrim(coalesce(p->>'references', '')), 1000), '');
  v_due numeric := (p->>'dueDays')::numeric;
  v_fixed numeric := nullif(p->>'fixedPrice', '')::numeric;
  v_budget text := coalesce(p->>'budgetRange', 'unsure');
  v_answers jsonb;
begin
  if v_cat is null or v_cat not in ('web','design','photo','writing','tutor','cad','it','event','other') then raise exception 'เลือกหมวดงาน'; end if;
  if char_length(v_title) < 6 then raise exception 'ตั้งหัวข้องานให้ชัด อย่างน้อย 6 ตัวอักษร'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้องานยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(v_detail) > 2000 then raise exception 'รายละเอียดยาวเกิน 2,000 ตัวอักษร'; end if;
  select jsonb_agg(jsonb_build_object('q', left(btrim(coalesce(x->>'q', '')), 200), 'a', left(btrim(x->>'a'), 300)))
    into v_answers
  from jsonb_array_elements(case when jsonb_typeof(p->'answers') = 'array' then p->'answers' else '[]'::jsonb end) x
  where btrim(coalesce(x->>'a', '')) <> '';
  if coalesce(jsonb_array_length(v_answers), 0) < 2 and char_length(v_detail) < 10 then
    raise exception 'ตอบคำถามด้านบนอย่างน้อย 2 ข้อ หรือเล่ารายละเอียดสั้น ๆ ฟรีแลนซ์จะได้ประเมินราคาได้';
  end if;
  if v_due is null or v_due not between 1 and 60 then raise exception 'ระยะเวลา 1–60 วัน'; end if;
  if v_mode = 'onsite' and v_place is null then raise exception 'งานนัดเจอ: บอกสถานที่'; end if;
  if v_meet is not null and v_meet < now() then raise exception 'วันเวลานัดต้องเป็นเวลาข้างหน้า'; end if;
  if v_cat = 'other' and char_length(v_custom) not between 2 and 30 then
    raise exception 'หมวดอื่น ๆ: บอกว่าเป็นงานประเภทไหน เช่น “แต่งหน้ารับปริญญา”';
  end if;
  if v_fixed is not null and round(v_fixed) not between 100 and 100000 then raise exception 'ราคาที่ตั้ง ฿100–100,000'; end if;
  if v_budget not in ('unsure','lt1k','1k3k','3k10k','gt10k') then v_budget := 'unsure'; end if;
  return jsonb_build_object(
    'category', v_cat, 'custom_type', case when v_cat = 'other' then v_custom end, 'mode', v_mode,
    'place', case when v_mode = 'onsite' then v_place end, 'meet_at', v_meet, 'title', v_title, 'detail', v_detail,
    'references_text', v_refs, 'answers', v_answers,
    'budget_range', case when v_fixed is not null then 'unsure' else v_budget end,
    'fixed_price', round(v_fixed)::int, 'due_days', round(v_due)::int);
end $$;

/* ---------- ผู้จ้าง: โพสต์ / แก้ / ปิด / ลบ ---------- */
create or replace function public.create_job_post(p_actor uuid, p_input jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v jsonb; v_id text;
begin
  perform _require(p_actor, 'request');
  v := _job_post_input(p_input);
  insert into job_posts (requester_id, category, custom_type, mode, place, meet_at, title, detail, references_text, answers, budget_range, fixed_price, due_days)
  values (p_actor, v->>'category', v->>'custom_type', v->>'mode', v->>'place', (v->>'meet_at')::timestamptz, v->>'title', v->>'detail',
          v->>'references_text', case when jsonb_typeof(v->'answers') = 'array' then v->'answers' end, v->>'budget_range',
          (v->>'fixed_price')::int, (v->>'due_days')::int)
  returning id into v_id;
  perform _notify(p_actor, 'โพสต์งานแล้ว', '“' || (v->>'title') || '” รอฟรีแลนซ์ส่งข้อเสนอ', '/freelance/jobs/' || v_id, 'task');
  return v_id;
end $$;

create or replace function public._my_job_post(p_actor uuid, p_id text, p_verb text)
returns job_posts language plpgsql security definer set search_path = public as $$
declare j job_posts;
begin
  select * into j from job_posts where id = p_id for update;
  if not found or j.requester_id <> p_actor then raise exception '%ได้เฉพาะโพสต์ของคุณ', p_verb; end if;
  return j;
end $$;

create or replace function public.update_job_post(p_actor uuid, p_id text, p_input jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare j job_posts; v jsonb;
begin
  perform _require(p_actor);
  j := _my_job_post(p_actor, p_id, 'แก้ไข');
  if j.status <> 'open' then raise exception 'โพสต์นี้จ้างแล้วหรือปิดแล้ว แก้ไขไม่ได้'; end if;
  v := _job_post_input(p_input);
  update job_posts set category = v->>'category', custom_type = v->>'custom_type', mode = v->>'mode', place = v->>'place',
    meet_at = (v->>'meet_at')::timestamptz, title = v->>'title', detail = v->>'detail', references_text = v->>'references_text',
    answers = case when jsonb_typeof(v->'answers') = 'array' then v->'answers' end, budget_range = v->>'budget_range',
    fixed_price = (v->>'fixed_price')::int, due_days = (v->>'due_days')::int, edited_at = now()
  where id = j.id;
  -- ข้อเสนอเดิมอิงรายละเอียดเก่า → ปิดทั้งหมด (D-071)
  update proposals set status = 'closed' where job_id = j.id and status = 'active';
end $$;

create or replace function public.close_job_post(p_actor uuid, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare j job_posts;
begin
  perform _require(p_actor);
  j := _my_job_post(p_actor, p_id, 'ปิด');
  if j.status = 'open' then update job_posts set status = 'closed' where id = j.id; end if;
  update proposals set status = 'closed' where job_id = j.id and status = 'active';
end $$;

create or replace function public.delete_job_post(p_actor uuid, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare j job_posts;
begin
  perform _require(p_actor);
  j := _my_job_post(p_actor, p_id, 'ลบ');
  if j.status = 'hired' then raise exception 'โพสต์นี้จ้างแล้ว ลบไม่ได้ — ดูงานได้ที่งานของฉัน'; end if;
  delete from job_posts where id = j.id;
end $$;

/* ---------- ฟรีแลนซ์: ส่ง / ถอนข้อเสนอ ---------- */
create or replace function public.send_proposal(p_actor uuid, p_job text, p_input jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare
  j job_posts; v_id text; v_price numeric; v_scope text[];
  v_quick boolean := coalesce((p_input->>'quick')::boolean, false);
  v_days numeric := (p_input->>'days')::numeric;
  v_msg text := btrim(coalesce(p_input->>'message', ''));
  v_gig text := nullif(p_input->>'gigId', '');
  v_ms jsonb := case when jsonb_typeof(p_input->'milestones') = 'array' and jsonb_array_length(p_input->'milestones') > 1 then p_input->'milestones' end;
begin
  perform _require(p_actor, 'run');
  select * into j from job_posts where id = p_job for update;
  if not found or j.status <> 'open' then raise exception 'โพสต์นี้ปิดรับข้อเสนอแล้ว'; end if;
  if j.requester_id = p_actor then raise exception 'ส่งข้อเสนอให้โพสต์ของตัวเองไม่ได้'; end if;
  if is_blocked_between(p_actor, j.requester_id) then raise exception 'ส่งข้อเสนอไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  -- ขอรับงานแบบกดปุ่มเดียวได้เฉพาะโพสต์ที่ตั้งราคาเดียว และใช้ราคาของโพสต์เสมอ (D-093)
  if v_quick and j.fixed_price is null then raise exception 'โพสต์นี้ให้ฟรีแลนซ์เสนอราคาเอง'; end if;
  v_price := case when v_quick then j.fixed_price else round((p_input->>'price')::numeric) end;
  if v_price is null or v_price not between 100 and 100000 then raise exception 'ราคา ฿100–100,000'; end if;
  if v_days is null or v_days not between 1 and 60 then raise exception 'ระยะเวลา 1–60 วัน'; end if;
  if char_length(v_msg) < 10 then raise exception 'แนะนำตัวและบอกวิธีทำงานสั้น ๆ อย่างน้อย 10 ตัวอักษร'; end if;
  if char_length(v_msg) > 1000 then raise exception 'ข้อความยาวเกิน 1,000 ตัวอักษร'; end if;
  select coalesce(array_agg(left(btrim(x), 200)) filter (where btrim(x) <> ''), '{}') into v_scope
  from jsonb_array_elements_text(case when jsonb_typeof(p_input->'scope') = 'array' then p_input->'scope' else '[]'::jsonb end) x;
  if cardinality(v_scope) = 0 then raise exception 'บอกว่าผู้จ้างจะได้อะไรบ้าง อย่างน้อย 1 ข้อ'; end if;
  if v_gig is not null and not exists (select 1 from gigs where id = v_gig and owner_id = p_actor) then v_gig := null; end if;
  if v_ms is not null and (
    jsonb_array_length(v_ms) > 6
    or (select sum((x->>'percent')::numeric) from jsonb_array_elements(v_ms) x) <> 100
    or exists (select 1 from jsonb_array_elements(v_ms) x where btrim(coalesce(x->>'title', '')) = '' or (x->>'percent')::numeric <= 0)
  ) then raise exception 'แบ่งงวด: ตั้งชื่อทุกงวด และรวมกันต้องได้ 100%%'; end if;

  update proposals set status = 'closed' where job_id = j.id and freelancer_id = p_actor and status = 'active';
  insert into proposals (job_id, freelancer_id, price, days, scope, revisions, milestones, message, gig_id, quick)
  values (j.id, p_actor, v_price, round(v_days)::int, v_scope, greatest(0, round(coalesce((p_input->>'revisions')::numeric, 0)))::int,
          (select jsonb_agg(jsonb_build_object('title', left(btrim(x->>'title'), 60), 'percent', (x->>'percent')::numeric)) from jsonb_array_elements(v_ms) x),
          v_msg, v_gig, v_quick)
  returning id into v_id;
  perform _notify(j.requester_id, 'มีข้อเสนอใหม่', _user_name(p_actor) || ' เสนอ ฿' || to_char(v_price, 'FM999,999') || ' · “' || j.title || '”',
    '/freelance/jobs/' || j.id, 'task');
  return v_id;
end $$;

create or replace function public.withdraw_proposal(p_actor uuid, p_id text)
returns void language plpgsql security definer set search_path = public as $$
declare pr proposals;
begin
  perform _require(p_actor);
  select * into pr from proposals where id = p_id for update;
  if not found or pr.freelancer_id <> p_actor then raise exception 'ไม่พบข้อเสนอของคุณ'; end if;
  if pr.status <> 'active' then raise exception 'ข้อเสนอนี้ปิดไปแล้ว'; end if;
  update proposals set status = 'closed' where id = pr.id;
end $$;

/* ---------- ผู้จ้างเลือกข้อเสนอ → งานฟรีแลนซ์ (รอชำระ) + ห้องแชทของงาน ---------- */
create or replace function public.accept_proposal(p_actor uuid, p_id text)
returns text language plpgsql security definer set search_path = public as $$
declare
  pr proposals; j job_posts; v_task text; v_thread text; v_brief text; v_label text; v_when text;
  v_ms jsonb; v_used int := 0; v_n int; v_i int := 0; v_amt int; m jsonb;
begin
  perform _require(p_actor, 'request');
  select * into pr from proposals where id = p_id for update;
  if not found or pr.status <> 'active' then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;
  select * into j from job_posts where id = pr.job_id for update;
  if j.requester_id <> p_actor then raise exception 'เลือกได้เฉพาะข้อเสนอในโพสต์ของคุณ'; end if;
  if j.status <> 'open' then raise exception 'โพสต์นี้ปิดรับข้อเสนอแล้ว'; end if;
  if is_blocked_between(p_actor, pr.freelancer_id) then raise exception 'เลือกข้อเสนอนี้ไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;

  select concat_ws(E'\n', (select string_agg((a->>'q') || ': ' || (a->>'a'), E'\n') from jsonb_array_elements(coalesce(j.answers, '[]'::jsonb)) a),
                   nullif(j.detail, ''), case when j.references_text is not null then 'ข้อมูลเพิ่มเติม: ' || j.references_text end)
    into v_brief;
  if j.mode = 'onsite' then
    v_when := case when j.meet_at is not null then to_char(j.meet_at at time zone 'Asia/Bangkok', 'DD/MM/YYYY HH24:MI') || ' น.'
                   else 'ภายใน ' || pr.days || ' วัน (นัดวันเวลาในแชท)' end;
    v_label := 'นัดเจอ · ' || coalesce(j.place, 'ตกลงกันในแชท');
  else
    v_label := 'ทำงานออนไลน์ · ส่งงานในแอป';
  end if;
  if pr.milestones is not null and jsonb_array_length(pr.milestones) > 1 then
    v_n := jsonb_array_length(pr.milestones);
    v_ms := '[]'::jsonb;
    for m in select x from jsonb_array_elements(pr.milestones) x loop
      v_i := v_i + 1;
      v_amt := case when v_i = v_n then pr.price - v_used else round(pr.price * (m->>'percent')::numeric / 100)::int end;
      v_used := v_used + v_amt;
      v_ms := v_ms || jsonb_build_object('title', m->>'title', 'amount', v_amt, 'status', 'todo');
    end loop;
  end if;

  insert into chat_threads (title, gig_id) values (left(j.title, 80), pr.gig_id) returning id into v_thread;
  insert into thread_members (thread_id, user_id) values (v_thread, j.requester_id), (v_thread, pr.freelancer_id) on conflict do nothing;
  insert into tasks (kind, title, status, requester_id, ant_id, pickup_label, dropoff_label, items_total, fee, note, thread_id, freelance)
  values ('freelance', j.title, 'awaiting_payment', j.requester_id, pr.freelancer_id, v_label, v_label, pr.price, 0, nullif(left(v_brief, 400), ''), v_thread,
          jsonb_strip_nulls(jsonb_build_object(
            'gigId', pr.gig_id, 'mode', j.mode, 'place', case when j.mode = 'onsite' then j.place end, 'when', v_when,
            'brief', coalesce(v_brief, ''), 'days', pr.days, 'revisionsTotal', pr.revisions, 'revisionsLeft', pr.revisions,
            'deliveries', '[]'::jsonb, 'revisionNotes', '[]'::jsonb, 'milestones', v_ms)))
  returning id into v_task;
  update chat_threads set task_id = v_task where id = v_thread;
  insert into task_items (task_id, position, name, qty, price, detail)
  values (v_task, 1, left(j.title || ' · ตามข้อเสนอ', 80), 1, pr.price, 'ส่งงานใน ' || pr.days || ' วัน · ขอแก้ได้ไม่จำกัด');
  insert into task_private (task_id, contact_phone) values (v_task, coalesce((select phone from accounts where user_id = j.requester_id), ''));
  perform _event(v_task, 'awaiting_payment');

  update proposals set status = 'accepted' where id = pr.id;
  update proposals set status = 'closed' where job_id = j.id and id <> pr.id and status = 'active';
  update job_posts set status = 'hired', task_id = v_task where id = j.id;
  perform _system_message(v_thread, 'เลือกข้อเสนอ ฿' || to_char(pr.price, 'FM999,999') || ' แล้ว · ชำระ (DEMO) เพื่อให้ฟรีแลนซ์เริ่มงาน ระบบถือเงินไว้จนผู้จ้างกด “อนุมัติงาน”');
  perform _notify(pr.freelancer_id, 'ลูกค้าเลือกข้อเสนอของคุณแล้ว', '“' || j.title || '” · รอลูกค้าชำระ (DEMO) แล้วเริ่มงานได้', '/ant/jobs/' || v_task, 'task');
  return v_task;
end $$;

revoke execute on function public._job_post_input(jsonb), public.create_job_post(uuid, jsonb), public._my_job_post(uuid, text, text),
  public.update_job_post(uuid, text, jsonb), public.close_job_post(uuid, text), public.delete_job_post(uuid, text),
  public.send_proposal(uuid, text, jsonb), public.withdraw_proposal(uuid, text), public.accept_proposal(uuid, text)
  from public, anon, authenticated;
grant execute on function public._job_post_input(jsonb), public.create_job_post(uuid, jsonb), public._my_job_post(uuid, text, text),
  public.update_job_post(uuid, text, jsonb), public.close_job_post(uuid, text), public.delete_job_post(uuid, text),
  public.send_proposal(uuid, text, jsonb), public.withdraw_proposal(uuid, text), public.accept_proposal(uuid, text)
  to service_role;
revoke execute on function public.owns_job_post(text), public.has_proposal_on(text) from public, anon;
grant execute on function public.owns_job_post(text), public.has_proposal_on(text) to authenticated, service_role;
