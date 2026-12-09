-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 8: ปุ่ม DEMO ฝั่งฟรีแลนซ์ (ชีต Freelance แถว 20)
-- เหมือน demoCustomerInquiry / demoSellerQuote / demoBuyerAcceptQuote / demoClientAcceptProposal ใน mock
-- ใช้ได้เมื่อเปิด ALLOW_DEMO_RPC (registry: demo: true) และกดแทนได้เฉพาะ "บัญชีตัวอย่าง" (uuid 00000000-0000-4000-8000-…)
-- ไม่มีทางกดแทนผู้ใช้จริงคนอื่น

create or replace function public._is_demo_user(p uuid)
returns boolean language sql immutable set search_path = public as $$ select p::text like '00000000-0000-4000-8000-%' $$;
revoke execute on function public._is_demo_user(uuid) from public, anon, authenticated;
grant execute on function public._is_demo_user(uuid) to service_role;

-- ลูกค้าตัวอย่างทักบริการของฉัน + ขอใบเสนอราคา → คืน id ห้องแชท
create or replace function public.demo_customer_inquiry(p_actor uuid, p_gig text)
returns text language plpgsql security definer set search_path = public as $$
declare g gigs; v_who uuid; v_thread text; v_mode text;
begin
  perform _require(p_actor);
  select * into g from gigs where id = p_gig;
  if not found or g.owner_id <> p_actor then raise exception 'ใช้ได้กับบริการของคุณเท่านั้น'; end if;
  select u into v_who from unnest(array[
      '00000000-0000-4000-8000-000000000022', '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000008', '00000000-0000-4000-8000-000000000005']::uuid[]) with ordinality as x(u, i)
  where u <> p_actor and exists (select 1 from profiles where id = u) and can_request(u) and not is_blocked_between(p_actor, u)
  order by i limit 1;
  if v_who is null then raise exception 'ไม่มีลูกค้าตัวอย่างที่ทักได้'; end if;
  -- มีห้องคุยกับลูกค้าคนนี้อยู่แล้ว → เปิดห้องเดิม
  select th.id into v_thread from chat_threads th
  join thread_members m on m.thread_id = th.id and m.user_id = v_who
  where th.gig_id = g.id and th.task_id is null order by th.created_at limit 1;
  if v_thread is not null then return v_thread; end if;
  v_mode := case when g.mode = 'onsite' then 'onsite' else 'online' end;
  return request_quote(v_who, g.id, jsonb_build_object(
    'detail', 'อยากได้งานแบบ “' || g.title || '” สำหรับร้านค่ะ มีข้อมูลและรูปให้ครบแล้ว',
    'dueDays', least(60, g.days + 2),
    'budget', greatest(50, round(g.min_price * 1.2 / 50) * 50),
    'mode', v_mode,
    'place', case when v_mode = 'onsite' then coalesce(nullif(split_part(coalesce(g.area, ''), ' หรือ ', 1), ''), 'จุดนัดรับในมอ') end));
end $$;

-- ฟรีแลนซ์ (บัญชีตัวอย่าง) ส่งใบเสนอราคาในห้องที่ฉันทักไป → คืน id ใบเสนอราคา
create or replace function public.demo_seller_quote(p_actor uuid, p_thread text)
returns text language plpgsql security definer set search_path = public as $$
declare
  th chat_threads; g gigs; r quote_requests; l quotes;
  v_price int; v_days int; v_onsite boolean;
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  select * into th from chat_threads where id = p_thread;
  if th.gig_id is null or th.task_id is not null then raise exception 'ห้องนี้ไม่ใช่ห้องสอบถามบริการ'; end if;
  select * into g from gigs where id = th.gig_id;
  if g.owner_id = p_actor then raise exception 'นี่คือบริการของคุณเอง'; end if;
  if not _is_demo_user(g.owner_id) then raise exception 'DEMO: ใช้ได้กับบริการของบัญชีตัวอย่างเท่านั้น'; end if;
  select * into r from quote_requests where thread_id = p_thread order by created_at desc limit 1;
  select * into l from quotes where thread_id = p_thread order by created_at desc limit 1;
  -- ไม่ต่ำกว่าราคาเริ่มต้น · ถ้าเพิ่งโดนปฏิเสธว่าแพง/เวลาไม่ได้ → ปรับให้ (D-094)
  v_price := greatest(g.min_price, 50, (round(coalesce(r.budget * 1.1, g.min_price * 1.4) / 50) * 50)::int);
  v_days := least(60, coalesce(r.due_days, g.days));
  if l.id is not null and l.status = 'declined' then
    v_price := case when l.decline_reason like 'แพงไป%' then greatest(g.min_price, 50, (round(l.price * 0.85 / 50) * 50)::int) else l.price end;
    v_days := case when l.decline_reason like 'ระยะเวลาไม่ได้%' then greatest(1, l.days - 2) else l.days end;
  end if;
  v_onsite := g.mode = 'onsite' or r.mode = 'onsite';
  return send_quote(g.owner_id, p_thread, jsonb_strip_nulls(jsonb_build_object(
    'title', g.title,
    'scope', array_to_string(g.includes, ' · '),
    'price', v_price, 'days', v_days, 'revisions', 0,
    'milestones', case when v_price >= 3000 then '[{"title":"แบบร่าง / ส่วนแรก","percent":30},{"title":"งานเสร็จ","percent":70}]'::jsonb end,
    'meetAt', case when v_onsite then ((now() at time zone 'Asia/Bangkok')::date + 3 + time '09:00') at time zone 'Asia/Bangkok' end,
    'meetPlace', case when v_onsite then coalesce(r.place, nullif(split_part(coalesce(g.area, ''), ' หรือ ', 1), ''), 'จุดนัดรับในมอ') end)));
end $$;

-- ลูกค้าตัวอย่างยอมรับใบเสนอราคาที่ฉันส่ง + ชำระ (DEMO) → คืน id งาน
create or replace function public.demo_buyer_accept_quote(p_actor uuid, p_quote text)
returns text language plpgsql security definer set search_path = public as $$
declare q quotes; v_task text;
begin
  perform _require(p_actor);
  select * into q from quotes where id = p_quote;
  if not found or q.status <> 'active' then raise exception 'ใบเสนอราคานี้ใช้ไม่ได้แล้ว'; end if;
  if q.seller_id <> p_actor then raise exception 'ใช้กับใบเสนอราคาที่คุณส่งเท่านั้น'; end if;
  if not _is_demo_user(q.buyer_id) then raise exception 'DEMO: ใช้ได้เมื่อลูกค้าเป็นบัญชีตัวอย่างเท่านั้น'; end if;
  v_task := accept_quote(q.buyer_id, q.id);
  perform pay_task(q.buyer_id, v_task);
  return v_task;
end $$;

-- ผู้จ้างตัวอย่างเลือกข้อเสนอที่ฉันส่ง + ชำระ (DEMO) → คืน id งาน
create or replace function public.demo_client_accept_proposal(p_actor uuid, p_id text)
returns text language plpgsql security definer set search_path = public as $$
declare pr proposals; j job_posts; v_task text;
begin
  perform _require(p_actor);
  select * into pr from proposals where id = p_id;
  if not found or pr.status <> 'active' or pr.freelancer_id <> p_actor then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;
  select * into j from job_posts where id = pr.job_id;
  if j.status <> 'open' then raise exception 'โพสต์นี้ปิดแล้ว'; end if;
  if not _is_demo_user(j.requester_id) then raise exception 'DEMO: ใช้ได้เมื่อผู้จ้างเป็นบัญชีตัวอย่างเท่านั้น'; end if;
  v_task := accept_proposal(j.requester_id, pr.id);
  perform pay_task(j.requester_id, v_task);
  return v_task;
end $$;

revoke execute on function public.demo_customer_inquiry(uuid, text), public.demo_seller_quote(uuid, text),
  public.demo_buyer_accept_quote(uuid, text), public.demo_client_accept_proposal(uuid, text) from public, anon, authenticated;
grant execute on function public.demo_customer_inquiry(uuid, text), public.demo_seller_quote(uuid, text),
  public.demo_buyer_accept_quote(uuid, text), public.demo_client_accept_proposal(uuid, text) to service_role;
