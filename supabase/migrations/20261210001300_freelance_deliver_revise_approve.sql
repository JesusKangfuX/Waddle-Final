-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 5: ส่งงาน · ขอแก้ · อนุมัติทีละงวดและโอนเงิน (ชีต Freelance แถว 15–17)
-- กติกาเดียวกับ deliverWork / requestRevision / approveFreelance ใน lib/data/mock/index.ts
-- กระเป๋าเงิน: งวดที่อนุมัติก่อนงวดสุดท้ายเป็นแถว release แยก (wallet_entries.milestone) · แถว hold เดิมลดลงตามงวดที่โอนไป

/* ---------- กระเป๋าเงิน: แถวของแต่ละงวด ---------- */
alter table public.wallet_entries add column if not exists milestone smallint check (milestone >= 0);
drop index if exists public.wallet_one_per_task;
create unique index if not exists wallet_one_per_task on public.wallet_entries (task_id, user_id) where milestone is null;
create unique index if not exists wallet_one_per_milestone on public.wallet_entries (task_id, user_id, milestone) where milestone is not null;

create or replace function public._hold_funds(p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  select * into t from tasks where id = p_task;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · เงินพักกลาง', t.total, 'hold')
  on conflict (task_id, user_id) where milestone is null do update
    set kind = 'hold', amount = excluded.amount, label = excluded.label, at = now();
end $$;

-- โอนก้อนสุดท้าย: งานฟรีแลนซ์ที่โอนบางงวดไปแล้วโอนเฉพาะยอดที่ยังพักอยู่ · งานอื่นโอนเต็ม total เหมือนเดิม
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
  perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
    'ผู้ฝากกดได้รับของ "' || t.title || '" · ฿' || v_amount || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
  perform _system_message(t.thread_id,
    'ผู้ฝากกด “ได้รับของแล้ว” · ระบบโอน ฿' || v_amount || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
end $$;

/* ---------- งวดงาน ---------- */

-- งวดที่กำลังทำ = งวดแรกที่ยังไม่โอน (0-based) · null = ไม่แบ่งงวด หรือโอนครบแล้ว
create or replace function public._fl_current_ms(p_fl jsonb)
returns int language sql immutable set search_path = public as $$
  select (x.ord - 1)::int from jsonb_array_elements(coalesce(p_fl->'milestones', '[]'::jsonb)) with ordinality as x(m, ord)
  where coalesce(x.m->>'status', 'todo') <> 'released' order by x.ord limit 1
$$;

-- งานฟรีแลนซ์ (ล็อกแถว)
create or replace function public._lock_freelance(p_task text)
returns tasks language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  t := _lock_task(p_task);
  if t.kind <> 'freelance' or t.freelance is null then raise exception 'งานนี้ไม่ใช่งานจ้างฟรีแลนซ์'; end if;
  return t;
end $$;

/* ---------- ฟรีแลนซ์ส่งงาน → รอผู้จ้างตรวจ ---------- */
create or replace function public.deliver_work(p_actor uuid, p_task text, p_note text, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_fl jsonb; v_i int; v_note text := btrim(coalesce(p_note, '')); v_link text := nullif(btrim(coalesce(p_link, '')), '');
begin
  perform _require(p_actor);
  t := _lock_freelance(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ส่งงานได้เฉพาะงานฟรีแลนซ์ที่คุณรับไว้'; end if;
  if t.status = 'paid' then
    perform _set_status(t.id, 'in_progress');
    t.status := 'in_progress';
  end if;
  if t.status <> 'in_progress' then raise exception 'ส่งงานได้หลังผู้จ้างชำระเงินแล้ว'; end if;
  if v_note = '' then raise exception 'เขียนสรุปสิ่งที่ส่งสั้น ๆ ก่อน'; end if;
  if char_length(v_note) > 1000 then raise exception 'สรุปงานยาวเกิน 1,000 ตัวอักษร'; end if;
  if char_length(coalesce(v_link, '')) > 500 then raise exception 'ลิงก์ยาวเกินไป'; end if;
  v_fl := t.freelance;
  v_i := _fl_current_ms(v_fl);
  if v_i is not null then
    v_fl := jsonb_set(v_fl, array['milestones', v_i::text, 'status'], '"delivered"');
    v_note := 'งวดที่ ' || (v_i + 1) || ' “' || (v_fl->'milestones'->v_i->>'title') || '”: ' || v_note;
  end if;
  v_fl := jsonb_set(v_fl, '{deliveries}', coalesce(v_fl->'deliveries', '[]'::jsonb)
    || jsonb_strip_nulls(jsonb_build_object('note', v_note, 'link', v_link, 'at', now())));
  update tasks set freelance = v_fl, updated_at = now() where id = t.id;
  perform _set_status(t.id, 'delivered');
  perform _system_message(t.thread_id, 'ฟรีแลนซ์ส่งงานแล้ว · ผู้จ้างดูงานแล้วกด “อนุมัติงาน” หรือ “ขอแก้”');
  perform _notify(t.requester_id, 'ฟรีแลนซ์ส่งงานแล้ว', '“' || t.title || '” · ตรวจงานแล้วกดอนุมัติหรือขอแก้', '/tasks/' || t.id);
end $$;

/* ---------- ผู้จ้างขอแก้ (ไม่จำกัดครั้ง · D-086) ---------- */
create or replace function public.request_revision(p_actor uuid, p_task text, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_fl jsonb; v_i int; v_body text := btrim(coalesce(p_note, '')); v_n int;
begin
  perform _require(p_actor);
  t := _lock_freelance(p_task);
  if t.requester_id <> p_actor then raise exception 'ขอแก้ได้เฉพาะงานที่คุณจ้าง'; end if;
  if t.status <> 'delivered' then raise exception 'ขอแก้ได้หลังฟรีแลนซ์ส่งงานแล้ว'; end if;
  if char_length(v_body) < 5 then raise exception 'บอกสิ่งที่อยากให้แก้อย่างน้อย 5 ตัวอักษร'; end if;
  if char_length(v_body) > 1000 then raise exception 'คำขอแก้ยาวเกิน 1,000 ตัวอักษร'; end if;
  v_fl := jsonb_set(t.freelance, '{revisionNotes}', coalesce(t.freelance->'revisionNotes', '[]'::jsonb) || jsonb_build_object('note', v_body, 'at', now()));
  v_i := _fl_current_ms(v_fl);
  if v_i is not null then v_fl := jsonb_set(v_fl, array['milestones', v_i::text, 'status'], '"todo"'); end if;
  v_n := jsonb_array_length(v_fl->'revisionNotes');
  update tasks set freelance = v_fl, updated_at = now() where id = t.id;
  perform _set_status(t.id, 'in_progress');
  perform _system_message(t.thread_id, 'ผู้จ้างขอแก้ (ครั้งที่ ' || v_n || '): ' || v_body);
  perform _notify(t.ant_id, 'ผู้จ้างขอแก้งาน', '“' || t.title || '” · ' || left(v_body, 60), '/ant/jobs/' || t.id);
end $$;

/* ---------- อนุมัติงาน: ฟรีแลนซ์ = ทีละงวด · งานอื่นเหมือนเดิม ---------- */
create or replace function public.release_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_fl jsonb; v_i int; v_n int; v_m jsonb; v_amt int;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยืนยันได้เฉพาะงานของคุณ'; end if;
  if t.kind <> 'freelance' then
    if t.status not in ('in_progress','delivered') then raise exception 'กดได้รับของได้หลังมดเริ่มงานแล้ว'; end if;
    perform _release_funds(t.id);
    return;
  end if;

  if t.status <> 'delivered' then raise exception 'อนุมัติได้หลังฟรีแลนซ์ส่งงานแล้ว'; end if;
  v_fl := t.freelance;
  v_i := _fl_current_ms(v_fl);
  v_n := jsonb_array_length(coalesce(v_fl->'milestones', '[]'::jsonb));
  if v_i is not null then
    v_fl := jsonb_set(v_fl, array['milestones', v_i::text, 'status'], '"released"');
    update tasks set freelance = v_fl, updated_at = now() where id = t.id;
  end if;

  if v_i is not null and v_i < v_n - 1 then
    -- งวดก่อนงวดสุดท้าย: โอนเฉพาะงวดนี้ แล้วกลับไปทำงวดถัดไป
    v_m := v_fl->'milestones'->v_i;
    v_amt := (v_m->>'amount')::int;
    update wallet_entries set amount = greatest(amount - v_amt, 0)
    where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    insert into wallet_entries (user_id, task_id, label, amount, kind, milestone)
    values (t.ant_id, t.id, t.title || ' · งวดที่ ' || (v_i + 1) || ' ' || (v_m->>'title'), v_amt, 'release', v_i)
    on conflict (task_id, user_id, milestone) where milestone is not null do update
      set amount = excluded.amount, label = excluded.label, kind = 'release', at = now();
    perform _set_status(t.id, 'in_progress');
    perform _notify(t.ant_id, 'ลูกค้าอนุมัติงวดแล้ว',
      'งวดที่ ' || (v_i + 1) || ' “' || (v_m->>'title') || '” ฿' || v_amt || ' เข้ากระเป๋า (DEMO) · ทำงวดถัดไปต่อได้เลย', '/ant/jobs/' || t.id);
    perform _system_message(t.thread_id, 'ผู้จ้างอนุมัติงวดที่ ' || (v_i + 1) || ' “' || (v_m->>'title') || '” · ระบบโอน ฿' || v_amt
      || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO) · เริ่มงวดถัดไป');
    return;
  end if;

  -- งวดสุดท้าย / ไม่แบ่งงวด: ปิดงาน โอนยอดที่เหลือ · บริการได้ยอดงานจริงเพิ่ม (D-094)
  perform _release_funds(t.id);
  if t.freelance->>'gigId' is not null then
    update gigs set orders_done = orders_done + 1,
      recent_prices = (array_append(recent_prices, t.total))[greatest(1, cardinality(recent_prices) + 1 - 19):]
    where id = t.freelance->>'gigId';
  end if;
end $$;

revoke execute on function public._fl_current_ms(jsonb), public._lock_freelance(text), public.deliver_work(uuid, text, text, text),
  public.request_revision(uuid, text, text), public.release_task(uuid, text), public._hold_funds(text), public._release_funds(text)
  from public, anon, authenticated;
grant execute on function public._fl_current_ms(jsonb), public._lock_freelance(text), public.deliver_work(uuid, text, text, text),
  public.request_revision(uuid, text, text), public.release_task(uuid, text), public._hold_funds(text), public._release_funds(text)
  to service_role;
