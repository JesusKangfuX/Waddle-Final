-- Waddle · migration v2-6: ห้องออเดอร์ตลาด (ห้องกลุ่ม ผู้ซื้อ + ผู้ขาย + ไรเดอร์ · D-114) · ป้าย "แก้ไขแล้ว" ของประกาศขอยืม (D-071)
-- พบจาก flow บนฐานจริง 9 ธ.ค. (market-room, manage) · รันซ้ำได้

/* ---------- ห้องกลุ่ม ---------- */
alter table public.chat_threads add column if not exists is_group boolean not null default false;
create index if not exists chat_threads_group_task_idx on public.chat_threads (task_id) where is_group;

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
  th.is_group
from public.chat_threads th;

-- ออเดอร์ตลาดที่มีไรเดอร์: ห้องกลุ่มรวมผู้ซื้อ ผู้ขาย ไรเดอร์ · คุยส่วนตัวผู้ซื้อ↔ไรเดอร์ใช้ห้องงานเดิม
create or replace function public._ensure_order_group(p_task text, p_ant uuid)
returns text language plpgsql security definer set search_path = public as $$
declare t tasks; v_seller uuid; v_thread text;
begin
  select * into t from tasks where id = p_task;
  if t.kind <> 'market' or t.listing_id is null then return null; end if;
  select seller_id into v_seller from listings where id = t.listing_id;
  if v_seller is null or v_seller = p_ant or v_seller = t.requester_id then return null; end if;
  select id into v_thread from chat_threads where task_id = t.id and is_group;
  if v_thread is not null then
    -- ไรเดอร์คนใหม่ (หลังคนเดิมถอนตัว) เข้าห้องเดิม
    insert into thread_members (thread_id, user_id)
    select v_thread, u from unnest(array[t.requester_id, v_seller, p_ant]) as u on conflict do nothing;
    perform _system_message(v_thread, _user_name(p_ant) || ' (ไรเดอร์) เข้าห้องออเดอร์แล้ว');
    return v_thread;
  end if;
  insert into chat_threads (task_id, title, is_group) values (t.id, 'ห้องออเดอร์ · ' || t.title, true) returning id into v_thread;
  insert into thread_members (thread_id, user_id)
  select v_thread, u from unnest(array[t.requester_id, v_seller, p_ant]) as u on conflict do nothing;
  perform _system_message(v_thread, 'ห้องออเดอร์ “' || t.title || '” · ' || _user_name(t.requester_id) || ' (ผู้ซื้อ) · '
    || _user_name(v_seller) || ' (ผู้ขาย) · ' || _user_name(p_ant)
    || ' (ไรเดอร์) — ไว้ตามเรื่องออเดอร์ร่วมกัน ถ้าต้องคุยส่วนตัวใช้ห้องแชทงานของแต่ละฝ่าย');
  return v_thread;
end $$;

-- ได้คนรับงานแล้ว: ปิดข้อเสนออื่น · รอจ่าย · เปิดห้องแชท (+ ห้องออเดอร์ของตลาด)
create or replace function public._assign_runner(p_task text, p_ant uuid, p_message text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_thread text;
begin
  update task_bids set status = case when ant_id = p_ant then 'accepted' else 'closed' end
  where task_id = p_task and status = 'active';
  update tasks set ant_id = p_ant, status = 'awaiting_payment', expires_at = null, updated_at = now() where id = p_task;
  perform _event(p_task, 'awaiting_payment');
  v_thread := _ensure_task_thread(p_task);
  if p_message is not null then perform _system_message(v_thread, p_message); end if;
  perform _system_message(v_thread, _user_name(p_ant) || ' รับงานแล้ว · คนฝากชำระเงิน (DEMO) แล้วคนรับงานจึงเริ่มงาน');
  perform _ensure_order_group(p_task, p_ant);
  return v_thread;
end $$;

-- คนรับงานถอนตัว/เปลี่ยนคน: ไรเดอร์คนเดิมออกจากห้องออเดอร์ (คนใหม่เข้าเมื่อรับงาน ผ่าน _ensure_order_group)
create or replace function public._order_group_runner_left()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from thread_members m using chat_threads th
  where th.task_id = new.id and th.is_group and m.thread_id = th.id and m.user_id = old.ant_id;
  return new;
end $$;
drop trigger if exists tasks_order_group_runner on public.tasks;
create trigger tasks_order_group_runner after update of ant_id on public.tasks
  for each row when (old.ant_id is distinct from new.ant_id and old.ant_id is not null and new.kind = 'market')
  execute function public._order_group_runner_left();

/* ---------- ประกาศขอยืม: แก้ไขแล้ว ---------- */
alter table public.service_requests add column if not exists edited_at timestamptz;

create or replace function public.update_request(p_actor uuid, p_request text, p_title text, p_detail text, p_budget integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests; v_title text := trim(coalesce(p_title, '')); v_thread text;
begin
  perform _require(p_actor);
  r := _lock_request(p_request);
  if r.requester_id <> p_actor then raise exception 'แก้ไขได้เฉพาะประกาศของคุณ'; end if;
  if r.status <> 'open' then raise exception 'แก้ไขได้เฉพาะประกาศที่ยังเปิดรับข้อเสนอ'; end if;
  if char_length(v_title) < 4 then raise exception 'เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้อยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(coalesce(p_detail, '')) > 400 then raise exception 'รายละเอียดยาวเกิน 400 ตัวอักษร'; end if;
  if nullif(p_budget, 0) is not null and p_budget not between 1 and 500 then raise exception 'งบต้องอยู่ระหว่าง ฿1–500'; end if;
  update service_requests set title = v_title, detail = trim(coalesce(p_detail, '')), budget = nullif(p_budget, 0), edited_at = now()
  where id = r.id;
  -- ข้อเสนอเดิมอิงข้อมูลเก่า → ปิดทั้งหมด แจ้งในแชทให้ดูใหม่แล้วเสนออีกครั้ง (D-071)
  for v_thread in select o.thread_id from offers o where o.request_id = r.id and o.status = 'active' and o.thread_id is not null loop
    perform _system_message(v_thread, 'คนฝากแก้ไขประกาศ ข้อเสนอเดิมปิดอัตโนมัติ — ดูรายละเอียดล่าสุดแล้วเสนอใหม่ได้');
  end loop;
  update offers set status = 'closed' where request_id = r.id and status = 'active';
end $$;

/* ---------- สิทธิ์ (ฐานจริงรัน 9000 ไปแล้ว) ---------- */
revoke execute on function public._ensure_order_group(text, uuid), public._order_group_runner_left() from public, anon, authenticated;
grant execute on function public._ensure_order_group(text, uuid), public._order_group_runner_left() to service_role;
revoke execute on function public._assign_runner(text, uuid, text), public.update_request(uuid, text, text, text, integer) from public, anon, authenticated;
grant execute on function public._assign_runner(text, uuid, text), public.update_request(uuid, text, text, text, integer) to service_role;
