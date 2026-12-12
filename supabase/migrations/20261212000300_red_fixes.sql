-- แก้สีแดงรอบทดสอบ 2 (D-127)
--   1) แอดมินดูประวัติแชทของงานที่มีข้อพิพาทได้ (อ่านอย่างเดียว) — admin_task_messages
--   2) ฟรีแลนซ์ยกเลิกงานแบ่งงวด: บอกยอดคืนจริง (คืนเฉพาะเงินที่ยังถือไว้ · งวดที่อนุมัติแล้วเป็นของฟรีแลนซ์)
--   4) แอดมินตัดสินคืนบางส่วนได้ (split) + เขียนเหตุผลที่ส่งเข้าแชทให้ทั้งสองฝ่าย

/* ---------- 4) ข้อพิพาท: ยอดคืน + เหตุผล ---------- */
alter table public.disputes add column if not exists refund_amount integer;
alter table public.disputes add column if not exists resolution_note text;

do $$
declare c record;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.disputes'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) ilike '%resolution%'
             and pg_get_constraintdef(oid) not ilike '%resolution_note%'
  loop
    execute format('alter table public.disputes drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.disputes add constraint disputes_resolution_check
  check (resolution is null or resolution in ('refund_user', 'release_ant', 'split'));
alter table public.disputes drop constraint if exists disputes_resolution_note_len;
alter table public.disputes add constraint disputes_resolution_note_len
  check (resolution_note is null or char_length(resolution_note) <= 300);

-- task_view.dispute เพิ่ม refundAmount + note (แทนที่เฉพาะส่วนนี้ คอลัมน์อื่นเหมือนเดิม)
do $$
declare
  v text := pg_get_viewdef('public.task_view'::regclass);
  -- create or replace view ล้าง reloptions ถ้าไม่ระบุ → คง security_invoker=true (RLS ของผู้เรียก) ไว้เหมือนเดิม
  o text := (select array_to_string(reloptions, ', ') from pg_class where oid = 'public.task_view'::regclass);
begin
  if position('refundAmount' in v) = 0 then
    v := replace(v, '''resolvedAt'', d.resolved_at)',
                    '''resolvedAt'', d.resolved_at, ''refundAmount'', d.refund_amount, ''note'', d.resolution_note)');
    if position('refundAmount' in v) = 0 then raise exception 'task_view: หา dispute json ไม่เจอ'; end if;
    execute 'create or replace view public.task_view' || coalesce(' with (' || o || ')', '') || ' as ' || v;
  end if;
end $$;

drop function if exists public.resolve_dispute(uuid, text, text);
create or replace function public.resolve_dispute(p_actor uuid, p_task text, p_resolution text,
  p_refund integer default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_hold integer;
  v_runner integer;
  v_back integer;
  v_why text;
begin
  perform _require(p_actor, 'admin');
  t := _lock_task(p_task);
  if p_resolution not in ('refund_user', 'release_ant', 'split') then raise exception 'ผลการตัดสินไม่ถูกต้อง'; end if;
  if t.status <> 'disputed' or not exists (select 1 from disputes where task_id = t.id and resolution is null) then
    raise exception 'งานนี้ไม่มีข้อพิพาทที่รอตัดสิน';
  end if;
  if char_length(coalesce(v_note, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  v_why := coalesce(' · เหตุผล: ' || v_note, '');

  if p_resolution = 'split' then
    select amount into v_hold from wallet_entries
      where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    if v_hold is null or v_hold < 2 then raise exception 'งานนี้แบ่งเงินไม่ได้ · เลือกคืนเต็มหรือโอนเต็มแทน'; end if;
    if p_refund is null or p_refund < 1 or p_refund >= v_hold then
      raise exception 'ยอดคืนต้องอยู่ระหว่าง ฿1 ถึง ฿%', v_hold - 1;
    end if;
    v_runner := v_hold - p_refund;
    update disputes set resolution = 'split', refund_amount = p_refund, resolution_note = v_note,
      resolved_at = now(), resolved_by = p_actor where task_id = t.id;
    -- คืนคนฝาก (เข้ากระเป๋าถ้าจ่ายจากกระเป๋า · ไม่เกินที่จ่ายจริงหลังหักคูปอง)
    v_back := least(p_refund, greatest(v_hold - coalesce(t.coupon_amount, 0), 0));
    if t.paid_with = 'credit' and v_back > 0 then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนเงินบางส่วน “' || t.title || '” (DEMO)', v_back, t.id);
    end if;
    -- ส่วนที่เหลือโอนให้คนรับงาน → งานจบ
    update wallet_entries set kind = 'release', amount = v_runner, at = now(),
      label = t.title || ' · แอดมินตัดสินแบ่งเงิน · โอนเข้ากระเป๋าแล้ว'
      where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    update tasks set status = 'released', expires_at = null, updated_at = now(),
      closed_reason = 'แอดมินตัดสินแบ่งเงิน: คืนคนฝาก ฿' || p_refund || ' · โอนคนรับงาน ฿' || v_runner || ' (DEMO)'
      where id = t.id;
    perform _event(t.id, 'released');
    perform _notify(t.requester_id, 'แอดมินตัดสินแล้ว',
      '"' || t.title || '" · คืนเงินให้คุณ ฿' || p_refund || ' (DEMO)', '/tasks/' || t.id);
    perform _notify(t.ant_id, 'แอดมินตัดสินแล้ว',
      '"' || t.title || '" · ฿' || v_runner || ' เข้ากระเป๋า · คืนคนฝาก ฿' || p_refund || ' (DEMO)', '/ant/wallet');
    perform _system_message(t.thread_id,
      'แอดมินตัดสิน: คืนคนฝาก ฿' || p_refund || ' · โอนให้คนรับงาน ฿' || v_runner || ' (DEMO)' || v_why);
    return;
  end if;

  update disputes set resolution = p_resolution, resolution_note = v_note, resolved_at = now(), resolved_by = p_actor
    where task_id = t.id;
  if p_resolution = 'release_ant' then
    perform _release_funds(t.id);
  else
    update tasks set status = 'cancelled', updated_at = now(), closed_reason = 'แอดมินตัดสินคืนเงินคนฝาก (DEMO)' where id = t.id;
    perform _event(t.id, 'cancelled');
    perform _refund_holds(t.id);
  end if;
  perform _system_message(t.thread_id, case when p_resolution = 'release_ant'
    then 'แอดมินตัดสิน: โอนเงินให้คนรับงาน (DEMO)' else 'แอดมินตัดสิน: คืนเงินคนฝาก (DEMO)' end || v_why);
end $$;

/* ---------- 1) ประวัติแชทของงาน สำหรับแอดมิน (อ่านอย่างเดียว) ---------- */
create or replace function public.admin_task_messages(p_actor uuid, p_task text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor, 'admin');
  select * into t from tasks where id = p_task;
  if not found then raise exception 'ไม่พบงานนี้'; end if;
  if t.thread_id is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', m.id,
      'senderId', m.sender_id,
      'senderName', case when m.sender_id is null then null else coalesce(p.name, 'ผู้ใช้') end,
      'role', case when m.sender_id is null then 'system'
                   when m.sender_id = t.requester_id then 'requester'
                   when m.sender_id = t.ant_id then 'runner' else 'other' end,
      'text', m.text,
      'voice', m.voice_path is not null,
      'at', m.at)) order by m.at, m.id)
    from messages m left join profiles p on p.id = m.sender_id
    where m.thread_id = t.thread_id), '[]'::jsonb);
end $$;

/* ---------- 2) ฟรีแลนซ์/คนรับงานยกเลิก: บอกยอดคืนจริง ---------- */
create or replace function public.runner_cancel_job(p_actor uuid, p_task text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks; v_paid boolean; v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_held integer; v_released integer; v_money text;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ยกเลิกได้เฉพาะงานที่คุณรับไว้'; end if;
  if t.status not in ('awaiting_payment', 'paid', 'in_progress') then
    raise exception 'ส่งของไปแล้ว ยกเลิกไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก';
  end if;
  if char_length(coalesce(v_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
  v_paid := t.status in ('paid', 'in_progress');
  if v_paid then
    select coalesce(sum(amount), 0) into v_held from wallet_entries where task_id = t.id and kind = 'hold';
    select coalesce(sum(amount), 0) into v_released from wallet_entries
      where task_id = t.id and kind = 'release' and milestone is not null;
    v_money := case when v_released > 0
      then 'คืนเงินส่วนที่ยังไม่โอน ฿' || v_held || ' ให้คนฝาก · งวดที่อนุมัติแล้ว ฿' || v_released || ' เป็นของ' || _user_name(p_actor)
      else 'คืนเงินเต็มจำนวนให้คนฝาก' end;
  end if;
  update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
    closed_reason = 'คนรับงานยกเลิกตามที่คนฝากขอ' || coalesce(': ' || v_note, '') || case when v_paid then ' · ' || v_money || ' (DEMO)' else '' end
  where id = t.id;
  perform _event(t.id, 'cancelled');
  if v_paid then perform _refund_holds(t.id); end if;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';
  if t.request_id is not null then update service_requests set status = 'removed' where id = t.request_id; end if;
  perform _system_message(t.thread_id, _user_name(p_actor) || ' กดยกเลิกงานนี้ตามที่คนฝากขอ'
    || case when v_paid then ' · ระบบ' || v_money else '' end);
  perform _notify(t.requester_id, 'คนรับงานยกเลิกงานให้แล้ว',
    '"' || t.title || '"' || case when v_paid then ' · ' || v_money || ' (DEMO)' else '' end, '/tasks/' || t.id);
end $$;

/* สิทธิ์: เรียกผ่าน /api/rpc (service role) เท่านั้น */
revoke all on function public.resolve_dispute(uuid, text, text, integer, text), public.admin_task_messages(uuid, text),
  public.runner_cancel_job(uuid, text, text) from public, anon, authenticated;
grant execute on function public.resolve_dispute(uuid, text, text, integer, text), public.admin_task_messages(uuid, text),
  public.runner_cancel_job(uuid, text, text) to service_role;
