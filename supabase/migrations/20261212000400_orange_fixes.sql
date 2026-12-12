-- แก้สีส้มรอบทดสอบ 2 (D-128)
--   1) โอนเงินงานฟรีแลนซ์: แจ้งเตือน/ข้อความในแชทใช้คำของงานฟรีแลนซ์ ("ผู้จ้างอนุมัติงาน") แทน "คนฝากกดได้รับของ"
--      และใส่จุลภาคหลักพัน (฿1,100 ไม่ใช่ ฿1100)
--   2) ข้อความเปิดห้องคุยบริการฟรีแลนซ์เป็นกลาง ทั้งสองฝ่ายอ่านแล้วถูก (เดิม "คุณกดยอมรับ…" ฟรีแลนซ์อ่านแล้วผิดมุม)

create or replace function public._baht(p integer)
returns text language sql immutable set search_path = public as $$
  select '฿' || to_char(coalesce(p, 0), 'FM999,999,999,990')
$$;

create or replace function public._release_funds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_amount int;
begin
  select * into t from tasks where id = p_task;
  v_amount := t.total;
  if t.kind = 'freelance' then
    select coalesce(min(amount), t.total) into v_amount from wallet_entries
    where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
  end if;
  update tasks set status = 'released', expires_at = null, updated_at = now() where id = t.id;
  perform _event(t.id, 'released');
  update profiles set requests_done = requests_done + 1 where id = t.requester_id;
  update profiles set ant_jobs_done = ant_jobs_done + 1 where id = t.ant_id;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · โอนเข้ากระเป๋าแล้ว', v_amount, 'release')
  on conflict (task_id, user_id) where milestone is null do update
    set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
  if t.kind = 'freelance' then
    perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
      'ผู้จ้างอนุมัติงาน "' || t.title || '" · ' || _baht(v_amount) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      'ผู้จ้างกด “อนุมัติงาน” · ระบบโอน ' || _baht(v_amount) || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
  else
    perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
      'คนฝากกดได้รับของ "' || t.title || '" · ' || _baht(v_amount) || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      'คนฝากกด “ได้รับของแล้ว” · ระบบโอน ' || _baht(v_amount) || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
  end if;
end $$;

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
  perform _system_message(v_thread, 'ห้องคุยรายละเอียด · ยังไม่มีการเก็บเงิน · ฟรีแลนซ์ส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) แล้วผู้จ้างกดยอมรับหรือปฏิเสธ');
  return v_thread;
end $$;

-- ห้องที่เปิดไว้แล้วใช้ข้อความใหม่ด้วย
update public.messages
  set text = 'ห้องคุยรายละเอียด · ยังไม่มีการเก็บเงิน · ฟรีแลนซ์ส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) แล้วผู้จ้างกดยอมรับหรือปฏิเสธ'
  where sender_id is null
    and text = 'ห้องคุยรายละเอียด · ยังไม่มีการเก็บเงิน · ฟรีแลนซ์ส่งใบเสนอราคา (ไม่ต่ำกว่าราคาเริ่มต้น) คุณกดยอมรับหรือปฏิเสธได้';

revoke all on function public._baht(integer), public._release_funds(text), public._gig_room(uuid, public.gigs) from public, anon, authenticated;
grant execute on function public._baht(integer), public._release_funds(text), public._gig_room(uuid, public.gigs) to service_role;
