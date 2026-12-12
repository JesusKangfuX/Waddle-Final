-- D-130 · แก้บัคร้ายแรงจากรายงานตรวจ 12 ธ.ค. (B-03 B-04 B-05 B-07 B-08 B-69)
--
-- B-03/B-04/B-05/B-07: ปุ่มจำลอง (demo_*) ทำแทนได้เฉพาะ "บอท" = บัญชีตัวอย่าง (uuid 00000000-0000-4000-8000-…)
--   · ผู้ใช้จริงยังกดจำลองในงานของตัวเองได้ (บอทตัวอย่างมารับงาน/ส่งของ) เหมือนเดิม
--   · ทำแทนผู้ใช้จริงคนอื่นไม่ได้อีก ทั้งจ่ายเงิน ปล่อยเงิน ยอมรับข้อเสนอ ไล่คนรับงานออก และสร้างของขายในชื่อเขา
--   · จำลองให้เงินไหลเข้าบัญชีจริงไม่ได้ (คนฝากจำลองจ่าย/ปล่อยเงินได้เฉพาะเมื่อคนรับเงินก็เป็นบัญชีตัวอย่าง)
-- B-08: ลบงานที่มีประวัติเงินโอนแล้ว (งวดฟรีแลนซ์ที่อนุมัติ) หรือมีข้อพิพาทไม่ได้ — ประวัติเงินไม่หายตาม
-- B-69: ร้านนักศึกษายกเลิกออเดอร์รับเองที่ร้าน → ยกเลิกจริง คืนเงิน คืนสต็อก บอกเหตุผลลูกค้า (ไม่กลับขึ้นบอร์ดเป็นงานหิ้ว ฿0)

/* ------------------------------------------------------------------ */
/* ตัวช่วย: ทุก id ที่ส่งมา (ไม่นับ null) ต้องเป็นบัญชีตัวอย่าง                 */
/* ------------------------------------------------------------------ */
create or replace function public._demo_only(variadic p_ids uuid[])
returns void language plpgsql stable set search_path = public as $$
begin
  if exists (select 1 from unnest(p_ids) x where x is not null and not _is_demo_user(x)) then
    raise exception 'ปุ่มจำลองใช้ได้เฉพาะกับบัญชีตัวอย่าง (บอท) — ทำแทนผู้ใช้จริงไม่ได้';
  end if;
end $$;
revoke all on function public._demo_only(uuid[]) from public, anon, authenticated;
grant execute on function public._demo_only(uuid[]) to service_role;

/* ------------------------------------------------------------------ */
/* B-03 · demo_simulate_next                                          */
/* ------------------------------------------------------------------ */
create or replace function public.demo_simulate_next(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_ant uuid; v_i int; v_round int;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
  if t.ant_id = p_actor then
    -- คนรับงานจำลองคนฝาก (จ่าย/ได้รับของ → เงินเข้าคนรับงาน) = ทั้งสองฝ่ายต้องเป็นบัญชีตัวอย่าง
    perform _demo_only(t.requester_id, p_actor);
    if t.status = 'awaiting_payment' then perform pay_task(t.requester_id, t.id);
    elsif t.kind = 'freelance' and t.status = 'in_progress' then return;
    elsif t.status in ('in_progress', 'delivered') then perform release_task(t.requester_id, t.id);
    end if;
    return;
  end if;
  -- คนฝากจำลองคนรับงาน = คนรับงาน (ถ้ามีแล้ว) ต้องเป็นบอท · ยังไม่มีคนรับ → ระบบเลือกบอทให้เอง
  perform _demo_only(t.ant_id);
  case t.status
    when 'open' then
      v_ant := _pick_sim_ant(t.id);
      if t.open_price then
        update tasks set fee = coalesce(suggested_fee, 20), open_price = false, was_open_price = true where id = t.id;
      end if;
      perform _assign_runner(t.id, v_ant);
      perform _notify(t.requester_id, 'มีคนรับงานแล้ว', _user_name(v_ant) || ' รับงาน "' || t.title || '" · ชำระเงินเพื่อให้เริ่มงาน', '/tasks/' || t.id);
    when 'awaiting_payment' then perform pay_task(p_actor, t.id);
    when 'paid' then perform start_job(t.ant_id, t.id);
    when 'in_progress' then
      if t.kind = 'freelance' then
        v_i := _fl_current_ms(t.freelance);
        v_round := coalesce(jsonb_array_length(t.freelance->'deliveries'), 0) + 1;
        perform deliver_work(t.ant_id, t.id,
          case when v_i is not null then 'ส่งงานงวดนี้แล้ว ลองดูในลิงก์ได้เลย'
               when v_round = 1 then 'ส่งงานรอบแรกแล้ว ลองดูไฟล์ในลิงก์ได้เลย ถ้าอยากปรับตรงไหนกด “ขอแก้” ได้'
               else 'ส่งงานแก้รอบที่ ' || (v_round - 1) || ' แล้ว ปรับตามที่ขอครบ' end,
          'https://example.com/waddle-delivery (ตัวอย่าง)');
      else
        if _needs_receipt(t) then
          update tasks set receipt = jsonb_build_object('photo', 'demo-photo', 'amount', t.items_total, 'budget', t.items_total, 'refund', 0, 'at', now())
          where id = t.id;
          t := _lock_task(p_task);
        end if;
        perform deliver_job(t.ant_id, t.id, null, 'hand');
        update tasks set handoff_photo = 'demo-photo' where id = t.id and handoff_photo is null;
      end if;
    else return;
  end case;
end $$;

/* ------------------------------------------------------------------ */
/* B-04 · demo_auto_release                                           */
/* ------------------------------------------------------------------ */
create or replace function public.demo_auto_release(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
  -- เงินเข้าคนรับงาน → คนรับงานต้องเป็นบอท · คนรับงานกดเองได้เฉพาะเมื่อคนฝากก็เป็นบอท
  perform _demo_only(t.ant_id);
  if p_actor <> t.requester_id then perform _demo_only(t.requester_id); end if;
  if t.status <> 'delivered' then raise exception 'ใช้ได้หลังส่งของ/ส่งงานแล้วและรอยืนยัน'; end if;
  update tasks set auto_release_at = now() - interval '1 second' where id = t.id;
  perform _sweep_expired();
end $$;

/* ------------------------------------------------------------------ */
/* B-03 (ส่วน demo_runner_withdraw) · คนฝากจำลองให้คนรับงานถอนตัว          */
/* ------------------------------------------------------------------ */
create or replace function public.demo_runner_withdraw(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'จำลองได้เฉพาะงานของคุณ';
  end if;
  if p_actor <> t.ant_id then perform _demo_only(t.ant_id); end if;
  if t.ant_id is null or t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ยังไม่มีคนรับงานนี้ หรือส่งของไปแล้ว';
  end if;
  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');
end $$;

/* ------------------------------------------------------------------ */
/* B-05 · demo_accept_my_bid / demo_simulate_requester_accept         */
/* ------------------------------------------------------------------ */
create or replace function public.demo_accept_my_bid(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; b task_bids;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  perform _demo_only(t.requester_id);
  select * into b from task_bids where task_id = t.id and ant_id = p_actor and status = 'active';
  if not found or t.status <> 'open' or t.ant_id is not null then raise exception 'ไม่มีข้อเสนอของคุณที่รอคนฝากตอบ'; end if;
  update tasks set fee = b.fee, was_open_price = was_open_price or open_price, open_price = false where id = t.id;
  perform _assign_runner(t.id, p_actor, 'คนฝากเลือกข้อเสนอค่าหิ้ว ฿' || b.fee || ' ของ' || _user_name(p_actor));
  perform _notify(p_actor, 'คนฝากเลือกข้อเสนอของคุณ',
    '"' || t.title || '" ค่าหิ้ว ฿' || b.fee || ' · รอคนฝากชำระเงินแล้วเริ่มงานได้', '/ant/jobs/' || t.id);
end $$;

create or replace function public.demo_simulate_requester_accept(p_actor uuid, p_offer text)
returns text language plpgsql security definer set search_path = public as $$
declare o offers; r service_requests;
begin
  perform _require(p_actor);
  select * into o from offers where id = p_offer for update;
  if not found then raise exception 'ไม่พบข้อเสนอนี้'; end if;
  if o.ant_id <> p_actor then raise exception 'จำลองได้เฉพาะข้อเสนอของคุณ'; end if;
  select * into r from service_requests where id = o.request_id for update;
  perform _demo_only(r.requester_id);
  if o.status <> 'active' or r.status <> 'open' then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;
  return accept_offer(r.requester_id, o.id);
end $$;

/* ------------------------------------------------------------------ */
/* B-07 · demo_seller_post_new: ใช้ได้เฉพาะกับร้าน/โปรไฟล์ของบัญชีตัวอย่าง   */
/* ------------------------------------------------------------------ */
do $mig$
declare d text := replace(pg_get_functiondef('public.demo_seller_post_new(uuid,uuid)'::regprocedure), E'\r', '');
begin
  if position('_demo_only(p_user)' in d) = 0 then
    d := replace(d,
      $o$if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;$o$,
      $n$if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  perform _demo_only(p_user);$n$);
    if position('_demo_only(p_user)' in d) = 0 then raise exception 'demo_seller_post_new: ไม่พบจุดที่จะแก้'; end if;
    execute d;
  end if;
end $mig$;

/* ------------------------------------------------------------------ */
/* B-08 · delete_task: งานที่มีประวัติเงินโอนหรือข้อพิพาทลบไม่ได้            */
/* ------------------------------------------------------------------ */
create or replace function public.delete_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ลบได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('expired', 'cancelled') then raise exception 'ลบได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว'; end if;
  if exists (select 1 from wallet_entries w where w.task_id = t.id and w.kind = 'release')
     or exists (select 1 from disputes d where d.task_id = t.id) then
    raise exception 'งานนี้มีประวัติการเงินหรือข้อพิพาท ลบไม่ได้';
  end if;
  delete from tasks where id = t.id;
end $$;

/* ------------------------------------------------------------------ */
/* B-69 · withdraw_job: ร้านยกเลิกออเดอร์ของร้านตัวเอง                     */
/* ------------------------------------------------------------------ */
create or replace function public.withdraw_job(p_actor uuid, p_task text, p_reason text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; s stores; v_paid boolean; v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ถอนตัวได้เฉพาะงานที่คุณรับไว้'; end if;
  if t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ส่งของไปแล้ว ถอนตัวไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก';
  end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;

  -- ออเดอร์ของร้านนักศึกษาที่คนกดคือเจ้าของร้าน = ร้านยกเลิกออเดอร์ (ไม่ใช่คนรับงานถอนตัว)
  select * into s from stores where id = t.store_id and owner_id = p_actor;
  if found and t.kind = 'food' then
    v_paid := t.status in ('paid', 'in_progress');
    update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
      closed_reason = 'ร้านยกเลิกออเดอร์' || coalesce(': ' || v_note, '') || case when v_paid then ' · คืนเงินลูกค้าเต็มจำนวนแล้ว' else '' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    if v_paid then perform _refund_holds(t.id); end if;
    -- คืนสต็อกของที่สั่ง
    update menu_items mi set stock = mi.stock + n.qty
    from (select menu_item_id, sum(qty)::integer as qty from task_items
          where task_id = t.id and menu_item_id is not null group by 1) n
    where mi.id = n.menu_item_id and mi.store_id = s.id and mi.stock is not null;
    update task_bids set status = 'closed' where task_id = t.id and status = 'active';
    perform _system_message(t.thread_id, s.name || ' ยกเลิกออเดอร์นี้' || coalesce(' (' || v_note || ')', '')
      || case when v_paid then ' · ระบบคืนเงินให้ลูกค้าเต็มจำนวนแล้ว' else '' end);
    perform _notify(t.requester_id, 'ร้านยกเลิกออเดอร์',
      '"' || t.title || '"' || coalesce(' · ' || v_note, '') || case when v_paid then ' · คืนเงินเต็มจำนวนแล้ว' else '' end,
      '/tasks/' || t.id);
    return;
  end if;

  if p_reason is null or p_reason not in ('emergency','busy','requester_asked','unsafe','other') then
    raise exception 'เลือกเหตุผลที่ถอนตัว';
  end if;
  if p_reason in ('emergency','unsafe') then
    insert into reports (reporter_id, target_type, target_id, reason, detail)
    values (p_actor, 'task', t.id, 'unsafe',
      'คนรับงานถอนตัวกลางงาน: ' || case when p_reason = 'emergency' then 'เหตุฉุกเฉิน' else 'รู้สึกไม่ปลอดภัย' end
      || coalesce(' — ' || nullif(trim(p_note), ''), ''));
  end if;
  perform _runner_left(t.id, 'ant', p_reason, p_note);
end $$;
