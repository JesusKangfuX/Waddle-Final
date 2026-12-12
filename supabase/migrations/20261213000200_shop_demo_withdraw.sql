-- D-131 (B-97 ต่อ) · ปุ่มจำลอง "คนรับงานถอนตัว" ในออเดอร์ร้านนักศึกษา = ร้านยกเลิกออเดอร์ (คืนเงิน คืนสต็อก)
-- เดิมไปเรียก _runner_left → ออเดอร์ร้านกลายเป็นงานหิ้วค่าหิ้ว ฿0 บนบอร์ด · หน้าจอซ่อนปุ่มนี้แล้ว ฐานกันซ้ำอีกชั้น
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
  if t.kind = 'freelance' then
    perform runner_cancel_job(t.ant_id, t.id, 'จำลองเหตุฉุกเฉิน');
    return;
  end if;
  if exists (select 1 from stores s where s.id = t.store_id and s.owner_id = t.ant_id) then
    perform withdraw_job(t.ant_id, t.id, 'emergency', 'จำลองเหตุฉุกเฉิน');
    return;
  end if;
  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');
end $$;
