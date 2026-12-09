-- ฝากซ้ำ (repost) ให้ตรงกับหน้าจอใหม่: งานที่ยกเลิกเองก็ฝากซ้ำได้ ไม่ใช่แค่งานหมดเวลา
-- + ยกเลิกงานแล้วคืนสินค้าตลาดที่ติดจองไว้ และปิดข้อเสนอค่าหิ้วที่ค้างอยู่ (เหมือนตอนงานหมดเวลา)

create or replace function public.cancel_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_paid boolean;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยกเลิกได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('open','awaiting_payment','paid') then
    raise exception 'มดเริ่มงานแล้ว ยกเลิกไม่ได้ — ใช้ “มีปัญหากับงานนี้” หรือ SOS';
  end if;
  v_paid := t.status = 'paid';
  update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
    closed_reason = case when v_paid then 'ผู้ฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)' else 'ผู้ฝากยกเลิก' end
  where id = t.id;
  perform _event(t.id, 'cancelled');
  if v_paid then perform _refund_holds(t.id); end if;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';
  if t.listing_id is not null then update listings set status = 'available' where id = t.listing_id and status = 'reserved'; end if;
  if t.request_id is not null then update service_requests set status = 'removed' where id = t.request_id; end if;
  perform _system_message(t.thread_id, 'ผู้ฝากยกเลิกงานนี้แล้ว');
  perform _notify(t.ant_id, 'ผู้ฝากยกเลิกงาน', '"' || t.title || '" ถูกยกเลิกแล้ว', '/ant/jobs/' || t.id);
end $$;

create or replace function public.repost_task(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_at timestamptz; v_lead integer; v_wait integer; v_listing listings;
begin
  perform _require(p_actor, 'request');
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'โพสต์ซ้ำได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('expired', 'cancelled') then raise exception 'ฝากซ้ำได้เฉพาะงานที่หมดเวลาหรือยกเลิกแล้ว'; end if;

  -- งานนัดเวลา: เวลานัดต้องเหลืออย่างน้อย 30 นาที
  v_at := _scheduled_at(t.gift, t.library);
  if v_at is not null and v_at < now() + interval '30 minutes' then
    raise exception 'วันเวลาที่นัดไว้ผ่านไปแล้ว — ฝากใหม่แล้วเลือกเวลาใหม่';
  end if;

  -- ของในตลาด: ต้องยังว่างอยู่ แล้วติดจองอีกครั้ง
  if t.listing_id is not null then
    select * into v_listing from listings where id = t.listing_id for update;
    if not found or v_listing.status <> 'available' then raise exception 'สินค้านี้ติดจองหรือขายไปแล้ว'; end if;
    update listings set status = 'reserved' where id = v_listing.id;
  end if;

  -- เวลารอคนรับ: งานนัดล่วงหน้ารอได้จนก่อนเวลานัดเล็กน้อย ไม่งั้นใช้ค่าตั้งต้นตามประเภท (เหมือนตอนโพสต์)
  v_lead := case when t.gift is not null then 30 else 15 end;
  v_wait := case
    when v_at is not null and floor(extract(epoch from (v_at - now())) / 60) - v_lead > _wait_minutes(t.kind)
      then (floor(extract(epoch from (v_at - now())) / 60) - v_lead)::integer
    else _wait_minutes(t.kind) end;

  update tasks set status = 'open', ant_id = null, closed_reason = null, updated_at = now(),
    expires_at = now() + make_interval(mins => v_wait)
  where id = t.id;
  perform _event(t.id, 'open');
end $$;
