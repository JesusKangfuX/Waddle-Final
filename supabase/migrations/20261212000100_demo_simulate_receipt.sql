-- แก้ปุ่ม DEMO "จำลองขั้นต่อไป": งานปริ้น/ฝากซื้อที่ต้องมีใบเสร็จค่าของ (_needs_receipt จาก 20261210002600_frontend2.sql)
--   เดิมคนรับงานจำลองกดแจ้งส่งไม่ได้ → ขึ้น "ส่งรูปใบเสร็จค่าของก่อนแจ้งส่งของ" แล้วงานค้างที่ "กำลังทำ"
--   ตอนนี้คนรับงานจำลองแนบใบเสร็จตัวอย่าง (ยอดเท่างบค่าของ ไม่มีเงินคืน) ก่อนแจ้งส่ง
create or replace function public.demo_simulate_next(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_ant uuid; v_i int; v_round int;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then raise exception 'จำลองได้เฉพาะงานของคุณ'; end if;
  if t.ant_id = p_actor then
    if t.status = 'awaiting_payment' then perform pay_task(t.requester_id, t.id);
    elsif t.kind = 'freelance' and t.status = 'in_progress' then return;
    elsif t.status in ('in_progress', 'delivered') then perform release_task(t.requester_id, t.id);
    end if;
    return;
  end if;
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
        -- งานที่คนรับงานสำรองจ่ายค่าของ (ปริ้น/ฝากซื้อ) ต้องมีใบเสร็จก่อนแจ้งส่ง → คนรับงานจำลองแนบใบเสร็จตัวอย่างให้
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
/* แจ้งเตือนเรียกบทบาทให้ถูก: งานฟรีแลนซ์ = ผู้จ้าง/ฟรีแลนซ์ · ออเดอร์ร้าน = ลูกค้า/ร้าน · งานในมอ = คนฝาก/คนรับงาน */
/*   เดิมทุกงานขึ้น "คนฝากจ่ายเงินแล้ว" / "คนรับงานเริ่มงานแล้ว" (ร้านค้าเห็นชื่อร้านตัวเองเป็นหัวเรื่องด้วย)       */
/* ------------------------------------------------------------------ */
create or replace function pg_temp.patch(p_fn regprocedure, p_old text, p_new text)
returns void language plpgsql as $$
declare
  d text := replace(pg_get_functiondef(p_fn), E'\r', '');
  o text := replace(p_old, E'\r', '');
  n text := replace(p_new, E'\r', '');
begin
  if position(o in d) = 0 then raise exception 'patch: not found in %: %', p_fn, left(o, 80); end if;
  execute replace(d, o, n);
end $$;

select pg_temp.patch('public.pay_task(uuid,text,text,text)',
  $o$  perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);$o$,
  $n$  if t.kind = 'freelance' then
    perform _notify(t.ant_id, 'ผู้จ้างจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
  elsif exists (select 1 from stores st where st.id = t.store_id and st.owner_id = t.ant_id) then
    perform _notify(t.ant_id, 'ลูกค้าจ่ายเงินแล้ว', 'ออเดอร์ #' || upper(right(t.id, 6)) || ' · เตรียมของได้เลย', '/ant/jobs/' || t.id);
  else
    perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
  end if;$n$);

select pg_temp.patch('public.start_job(uuid,text)',
  $o$  perform _notify(t.requester_id, 'คนรับงานเริ่มงานแล้ว', t.title, '/tasks/' || t.id);$o$,
  $n$  perform _notify(t.requester_id,
    case when t.kind = 'freelance' then 'ฟรีแลนซ์เริ่มงานแล้ว'
         when exists (select 1 from stores st where st.id = t.store_id and st.owner_id = t.ant_id) then 'ร้านเริ่มเตรียมของแล้ว'
         else 'คนรับงานเริ่มงานแล้ว' end,
    t.title, '/tasks/' || t.id);$n$);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(regprocedure, text, text);
