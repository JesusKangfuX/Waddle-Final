-- ปุ่ม DEMO "จำลองขั้นต่อไป" กับงานฟรีแลนซ์ (เหมือน simulateNext ใน mock)
--   ผู้จ้างกด: จ่ายแล้ว → ฟรีแลนซ์เริ่มงาน · กำลังทำ → ฟรีแลนซ์ส่งงานผ่าน deliver_work (นับรอบ/งวด)
--   ฟรีแลนซ์กด: รอชำระ → ผู้จ้างจ่าย · ส่งแล้ว → ผู้จ้างอนุมัติ (ทีละงวด) · กำลังทำ → ไม่ทำอะไร (ต้องส่งงานเอง)
--   งานในมอเหมือนเดิมทุกอย่าง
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
        perform deliver_job(t.ant_id, t.id, null, 'hand');
        update tasks set handoff_photo = 'demo-photo' where id = t.id and handoff_photo is null;
      end if;
    else return;
  end case;
end $$;
