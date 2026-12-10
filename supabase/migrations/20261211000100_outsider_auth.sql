-- บุคคลทั่วไป (D-122): สมัครด้วยอีเมล + รหัสผ่าน หรือ Google · ยืนยันตัวตนด้วยบัตรประชาชน หรือพาสปอร์ต
-- การสมัครด้วยรหัสผ่านทำที่ /api/auth/signup (service role) — ฐานไม่ต้องเปลี่ยน trigger ผู้ใช้ใหม่
-- (_handle_new_user ตั้ง type = external อยู่แล้วสำหรับอีเมลที่ไม่ใช่ มจธ.)

-- ชนิดเอกสารที่ใช้ยืนยัน
alter table public.accounts add column if not exists id_doc_type text check (id_doc_type in ('thai_id','passport'));
alter table public.verification_requests add column if not exists doc_type text check (doc_type in ('thai_id','passport'));
alter table public.verification_requests add column if not exists doc_country text check (char_length(doc_country) <= 40);

-- เลขพาสปอร์ตมีตัวอักษรได้ → 4 ตัวท้ายเป็นตัวเลขหรืออักษรใหญ่
alter table public.verification_requests drop constraint if exists verification_requests_id_last4_check;
alter table public.verification_requests add constraint verification_requests_id_last4_check check (id_last4 ~ '^[0-9A-Z]{4}$');

drop function if exists public.submit_id_card(uuid, text, text, text, boolean);
create or replace function public.submit_id_card(
  p_actor uuid, p_id_number text, p_card_path text, p_selfie_path text, p_consent boolean,
  p_doc_type text default 'thai_id', p_country text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a accounts;
  v_type text := coalesce(nullif(trim(p_doc_type), ''), 'thai_id');
  v_number text;
  v_country text := nullif(trim(coalesce(p_country, '')), '');
  v_card text; v_selfie text; v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found then raise exception 'กรุณาเข้าสู่ระบบก่อน'; end if;
  if a.type = 'kmutt' then raise exception 'บัญชี มจธ. ยืนยันตัวตนด้วยบัตรนักศึกษา'; end if;
  if a.id_card = 'approved' then raise exception 'ยืนยันตัวตนผ่านแล้ว'; end if;
  if not coalesce(p_consent, false) then raise exception 'ต้องยินยอมให้ตรวจข้อมูลเอกสารก่อน'; end if;
  if v_type not in ('thai_id', 'passport') then raise exception 'เลือกชนิดเอกสารให้ถูกต้อง'; end if;

  if v_type = 'thai_id' then
    v_number := regexp_replace(coalesce(p_id_number, ''), '[^0-9]', '', 'g');
    if not _thai_id_valid(v_number) then raise exception 'เลขบัตรประชาชนไม่ถูกต้อง'; end if;
    v_country := null;
  else
    v_number := upper(regexp_replace(coalesce(p_id_number, ''), '[^0-9A-Za-z]', '', 'g'));
    if v_number !~ '^[A-Z0-9]{6,9}$' then raise exception 'เลขพาสปอร์ตต้องเป็นตัวอักษรหรือตัวเลข 6–9 ตัว'; end if;
    if v_country is null then raise exception 'ระบุประเทศที่ออกพาสปอร์ต'; end if;
    if char_length(v_country) > 40 then raise exception 'ชื่อประเทศยาวเกินไป'; end if;
  end if;

  if coalesce(trim(p_card_path), '') = '' or coalesce(trim(p_selfie_path), '') = '' then raise exception 'แนบรูปเอกสารและรูปถ่ายคู่เอกสาร'; end if;
  v_card := _own_id_doc(p_actor, p_card_path, 'แนบรูปเอกสารและรูปถ่ายคู่เอกสาร');
  v_selfie := _own_id_doc(p_actor, p_selfie_path, 'แนบรูปเอกสารและรูปถ่ายคู่เอกสาร');
  if v_card = v_selfie then raise exception 'แนบรูปเอกสารและรูปถ่ายคู่เอกสารแยกกัน'; end if;

  update verification_requests set status = 'rejected', reason = 'ส่งใหม่', reviewed_at = now(), doc_paths = '{}'
  where user_id = p_actor and kind = 'id_card' and status = 'pending';
  insert into verification_requests (user_id, kind, id_last4, doc_paths, doc_type, doc_country)
  values (p_actor, 'id_card', right(v_number, 4), array[v_card, v_selfie], v_type, v_country)
  returning id into v_id;
  update accounts set id_card = 'pending', id_doc_type = v_type, consent_at = now(), updated_at = now() where user_id = p_actor;
  return jsonb_build_object('approved', true, 'docPaths', to_jsonb(_apply_verification(v_id, true, null, null)));
end $$;

revoke execute on function public.submit_id_card(uuid, text, text, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.submit_id_card(uuid, text, text, text, boolean, text, text) to service_role;
