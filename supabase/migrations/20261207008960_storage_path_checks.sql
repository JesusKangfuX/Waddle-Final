-- Waddle · รูปส่งของ/ข้อความเสียงต้องเป็นไฟล์ที่อัปโหลดจริงในโฟลเดอร์ของงาน/ห้องนั้น
-- เจอจากการทดสอบ 2 เบราว์เซอร์บนฐานจริง: deliver_job รับชื่อไฟล์อะไรก็ได้ (เช่น "handoff.png") แล้วเก็บเป็น path ปลอม
-- รูปบัตร (id-docs) ตรวจแบบนี้อยู่แล้วใน _own_id_doc (migration 700)

-- คืน path ที่ตรวจแล้ว หรือ null ถ้าไม่ได้แนบ · ต้องเป็น <folder>/<ไฟล์> และมีไฟล์อยู่ใน bucket จริง
create or replace function public._own_storage_file(p_bucket text, p_folder text, p_path text, p_msg text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v text := nullif(trim(coalesce(p_path, '')), '');
begin
  if v is null then return null; end if;
  if char_length(v) > 300 or v like '/%' or position('..' in v) > 0
     or split_part(v, '/', 1) <> p_folder or split_part(v, '/', 2) = '' then
    raise exception '%', p_msg;
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = p_bucket and o.name = v) then
    raise exception '%', p_msg;
  end if;
  return v;
end $$;

create or replace function public.deliver_job(p_actor uuid, p_task text, p_photo text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  t tasks;
  v_photo text;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status <> 'in_progress' then raise exception 'เริ่มทำงานก่อนจึงแจ้งส่งของได้'; end if;
  v_photo := _own_storage_file('handoff', t.id, p_photo, 'รูปส่งของไม่ถูกต้อง แนบรูปใหม่อีกครั้ง');
  update tasks set handoff_photo = coalesce(v_photo, handoff_photo) where id = t.id;
  perform _set_status(t.id, 'delivered');
  perform _system_message(t.thread_id, 'มดแจ้งว่าส่งของแล้ว · ผู้ฝากได้ของครบแล้วกด “ได้รับของแล้ว” เงินจะโอนให้มดทันที');
  perform _notify(t.requester_id, 'มดแจ้งว่าส่งของแล้ว',
    'ได้ของครบแล้วกด “ได้รับของแล้ว” เพื่อโอนเงินให้มด — ' || t.title, '/tasks/' || t.id);
end $$;

create or replace function public.send_voice_message(p_actor uuid, p_thread text, p_duration integer, p_path text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_sec integer;
  v_path text;
begin
  perform _require(p_actor);
  perform _require_member(p_actor, p_thread);
  if p_duration is null then raise exception 'ไม่พบความยาวของข้อความเสียง'; end if;
  if _thread_blocked(p_actor, p_thread) then raise exception 'ส่งข้อความไม่ได้ — คุณหรืออีกฝ่ายบล็อกกันอยู่'; end if;
  v_path := _own_storage_file('voice', p_thread, p_path, 'ไฟล์เสียงไม่ถูกต้อง อัดใหม่อีกครั้ง');
  v_sec := greatest(1, least(60, p_duration));
  insert into messages (thread_id, sender_id, text, voice_path, voice_duration)
  values (p_thread, p_actor, '', v_path, v_sec);
  update chat_threads set last_message = 'ข้อความเสียง ' || _voice_length(v_sec), last_at = clock_timestamp()
  where id = p_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = p_thread and user_id = p_actor;
  perform _notify_chat(p_actor, p_thread, 'ส่งข้อความเสียง ' || _voice_length(v_sec));
end $$;

-- [demo] บอทมดแจ้งส่งของ: ไม่มีไฟล์จริง → ส่งแบบไม่แนบรูป แล้วติดป้าย "demo-photo" (หน้าเว็บแสดงภาพจำลอง เหมือนข้อมูลตัวอย่าง)
create or replace function public.demo_simulate_next(p_actor uuid, p_task text)
returns void language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'จำลองได้เฉพาะงานของคุณ';
  end if;

  -- ฉันเป็นมด → จำลองฝั่งผู้ฝาก
  if t.ant_id = p_actor then
    if t.status = 'awaiting_payment' then
      perform pay_task(t.requester_id, t.id);
    elsif t.status in ('in_progress', 'delivered') then
      perform release_task(t.requester_id, t.id);
    end if;
    return;
  end if;

  -- ฉันเป็นผู้ฝาก → จำลองฝั่งมด
  case t.status
    when 'open' then
      perform accept_job(_pick_sim_ant(t.id), t.id);
    when 'awaiting_payment' then
      perform pay_task(p_actor, t.id);
    when 'paid' then
      perform start_job(t.ant_id, t.id);
    when 'in_progress' then
      perform deliver_job(t.ant_id, t.id, null);
      update tasks set handoff_photo = 'demo-photo' where id = t.id and handoff_photo is null;
    else
      return;
  end case;
end $$;

-- ฐานจริงรัน 9000 ไปแล้ว: ตั้งสิทธิ์ของฟังก์ชันใหม่ที่นี่ด้วย (เรียกได้เฉพาะ service_role ผ่าน /api/rpc)
revoke execute on function public._own_storage_file(text, text, text, text) from public, anon, authenticated;
grant execute on function public._own_storage_file(text, text, text, text) to service_role;
