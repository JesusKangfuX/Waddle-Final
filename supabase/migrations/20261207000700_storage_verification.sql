-- Waddle · migration 7: ไฟล์อัปโหลด (Supabase Storage) + ยืนยันตัวตนฝั่งเซิร์ฟเวอร์ (FR-26, FR-27, FR-30, NFR-05)
-- path ในแต่ละ bucket (docs/BACKEND.md §8): avatars/<userId>/… · banners/<userId>/… · id-docs/<userId>/…
--                                          handoff/<taskId>/… · voice/<threadId>/…
-- ชื่อไฟล์ใน storage.objects ไม่มีชื่อ bucket นำหน้า → (storage.foldername(name))[1] = โฟลเดอร์แรก

/* ================================================================== */
/* 1. Buckets                                                          */
/* ================================================================== */
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars', 'avatars', true,  2 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('banners', 'banners', true,  5 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('handoff', 'handoff', false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp']),
  ('voice',   'voice',   false, 1 * 1024 * 1024, array['audio/webm','audio/ogg','audio/mp4','audio/mpeg']),
  ('id-docs', 'id-docs', false, 5 * 1024 * 1024, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

/* ================================================================== */
/* 2. สิทธิ์ไฟล์ (RLS บน storage.objects)                               */
/*    อัปโหลดต้องมี INSERT · อัปโหลดทับ (upsert) ต้องมี SELECT + UPDATE   */
/*    bucket public ดาวน์โหลดผ่าน public URL ได้โดยไม่ผ่าน policy        */
/*    server ลบไฟล์ด้วย service role (ข้าม RLS) → ไม่มี policy ลบ id-docs  */
/* ================================================================== */
drop policy if exists waddle_profile_images_select on storage.objects;
drop policy if exists waddle_profile_images_insert on storage.objects;
drop policy if exists waddle_profile_images_update on storage.objects;
drop policy if exists waddle_profile_images_delete on storage.objects;
drop policy if exists waddle_id_docs_insert on storage.objects;
drop policy if exists waddle_id_docs_select on storage.objects;
drop policy if exists waddle_handoff_insert on storage.objects;
drop policy if exists waddle_handoff_select on storage.objects;
drop policy if exists waddle_voice_insert on storage.objects;
drop policy if exists waddle_voice_select on storage.objects;

-- รูปโปรไฟล์และแบนเนอร์: จัดการได้เฉพาะในโฟลเดอร์ของตัวเอง
create policy waddle_profile_images_select on storage.objects for select to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_update on storage.objects for update to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_profile_images_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','banners') and (storage.foldername(name))[1] = (select auth.uid())::text);

-- เอกสารยืนยันตัวตน: อัปได้เฉพาะโฟลเดอร์ตัวเอง · เห็นเฉพาะเจ้าของและแอดมิน · ผู้ใช้ลบเองไม่ได้ (ระบบลบหลังตรวจ)
create policy waddle_id_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'id-docs' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy waddle_id_docs_select on storage.objects for select to authenticated
  using (bucket_id = 'id-docs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin((select auth.uid()))));

-- รูปตอนส่งของ: อัปได้เฉพาะมดของงานนั้นตอนกำลังทำ · เห็นได้เฉพาะผู้ฝาก มด แอดมิน
create policy waddle_handoff_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'handoff' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and t.ant_id = (select auth.uid())
      and t.status = 'in_progress'));
create policy waddle_handoff_select on storage.objects for select to authenticated
  using (bucket_id = 'handoff' and exists (
    select 1 from public.tasks t
    where t.id = (storage.foldername(name))[1]
      and (t.requester_id = (select auth.uid()) or t.ant_id = (select auth.uid()) or public.is_admin((select auth.uid())))));

-- ข้อความเสียง: สมาชิกห้องแชทเท่านั้น
create policy waddle_voice_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and public.is_thread_member((storage.foldername(name))[1]));
create policy waddle_voice_select on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.is_thread_member((storage.foldername(name))[1]));

/* ================================================================== */
/* 3. ตัวช่วยตรวจเอกสาร                                                */
/* ================================================================== */

-- เลขบัตรประชาชนไทย 13 หลัก หลักสุดท้ายเป็น check digit — ตรงกับ isThaiIdValid ใน lib/identity.ts
create or replace function public._thai_id_valid(p_id text)
returns boolean language plpgsql immutable as $$
declare
  d text := regexp_replace(coalesce(p_id, ''), '[^0-9]', '', 'g');
  s integer := 0;
begin
  if char_length(d) <> 13 then return false; end if;
  for i in 1..12 loop
    s := s + substr(d, i, 1)::integer * (14 - i);
  end loop;
  return (11 - s % 11) % 10 = substr(d, 13, 1)::integer;
end $$;

-- รับ path ไฟล์ใน bucket id-docs ทั้งแบบ "<uid>/x.jpg" และ "id-docs/<uid>/x.jpg"
-- ต้องอยู่ในโฟลเดอร์ของผู้ใช้และอัปโหลดไว้จริงแล้ว · คืนชื่อไฟล์แบบไม่มีชื่อ bucket
create or replace function public._own_id_doc(p_actor uuid, p_path text, p_missing text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v text := trim(coalesce(p_path, ''));
begin
  if v = '' then raise exception '%', p_missing; end if;
  if v like 'id-docs/%' then v := substr(v, 9); end if;
  if v like '/%' or position('..' in v) > 0 or split_part(v, '/', 1) <> p_actor::text or split_part(v, '/', 2) = '' then
    raise exception 'ไฟล์เอกสารไม่ถูกต้อง อัปโหลดใหม่อีกครั้ง';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'id-docs' and o.name = v) then
    raise exception 'ไม่พบไฟล์เอกสาร อัปโหลดใหม่อีกครั้ง';
  end if;
  return v;
end $$;

-- ตรวจคำขอหนึ่งรายการ (ใช้ร่วมระหว่างแอดมินกับปุ่ม DEMO) · คืนรายการไฟล์ที่ต้องลบ (FR-30)
create or replace function public._apply_verification(p_request text, p_approve boolean, p_reviewer uuid, p_reason text)
returns text[] language plpgsql security definer set search_path = public as $$
declare
  v verification_requests;
  v_status text := case when p_approve then 'approved' else 'rejected' end;
begin
  select * into v from verification_requests where id = p_request for update;
  if not found then raise exception 'ไม่พบคำขอยืนยันตัวตน'; end if;
  if v.status <> 'pending' then raise exception 'คำขอนี้ตรวจไปแล้ว'; end if;

  -- เก็บแค่ผล ผู้ตรวจ วันที่ — ลบรายการไฟล์ออกจากแถว
  update verification_requests
    set status = v_status, reviewed_by = p_reviewer, reviewed_at = now(),
        reason = nullif(trim(coalesce(p_reason, '')), ''), doc_paths = '{}'
  where id = v.id;

  if v.kind = 'student_card' then
    update accounts set student_card = v_status, updated_at = now() where user_id = v.user_id;
  else
    update accounts set id_card = v_status, updated_at = now() where user_id = v.user_id;
  end if;

  -- ผ่านขั้นสุดท้ายแล้ว = verified (คน มจธ.: อีเมล + บัตรนักศึกษา · คนนอก: บัตรประชาชน)
  update profiles p set verified = coalesce((
    select case when a.type = 'kmutt' then a.email_verified and a.student_card = 'approved'
                else a.id_card = 'approved' end
    from accounts a where a.user_id = p.id), false)
  where p.id = v.user_id;

  if p_approve then
    perform _notify(v.user_id, 'ยืนยันตัวตนสำเร็จ', 'เอกสารผ่านการตรวจแล้ว ใช้งานได้เต็มที่', '/profile', 'system');
  else
    perform _notify(v.user_id, 'เอกสารยืนยันตัวตนไม่ผ่าน',
      coalesce(nullif(trim(coalesce(p_reason, '')), '') || ' — ', '') || 'ส่งเอกสารใหม่ได้ที่หน้ายืนยันตัวตน', '/verify', 'system');
  end if;
  return v.doc_paths;
end $$;

create or replace function public._notify_admins_verification(p_user uuid, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
declare v_admin uuid;
begin
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีเอกสารรอตรวจ',
      _user_name(p_user) || ' ส่ง' || case when p_kind = 'student_card' then 'บัตรนักศึกษา' else 'บัตรประชาชน' end,
      '/admin/users', 'system');
  end loop;
end $$;

/* ================================================================== */
/* 4. ฟังก์ชันที่เรียกผ่าน /api/rpc                                     */
/* ================================================================== */

-- คน มจธ. ขั้นที่ 2: รหัสนักศึกษา 11 หลัก + รูปบัตร (FR-26)
create or replace function public.submit_student_card(p_actor uuid, p_student_id text, p_doc_path text)
returns text language plpgsql security definer set search_path = public as $$
declare
  a accounts;
  v_sid text := trim(coalesce(p_student_id, ''));
  v_path text;
  v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found or a.type <> 'kmutt' or not a.email_verified then raise exception 'ยืนยันอีเมล มจธ. ก่อน'; end if;
  if a.student_card = 'approved' then raise exception 'บัตรนักศึกษาผ่านการตรวจแล้ว'; end if;
  if a.student_card = 'pending' then raise exception 'บัตรนักศึกษารอตรวจอยู่ รอแอดมินสักครู่'; end if;
  if v_sid !~ '^[0-9]{11}$' then raise exception 'รหัสนักศึกษาต้องเป็นตัวเลข 11 หลัก'; end if;
  if exists (select 1 from accounts where student_id = v_sid and user_id <> p_actor and student_card = 'approved') then
    raise exception 'รหัสนักศึกษานี้ใช้ยืนยันบัญชีอื่นไปแล้ว';
  end if;
  v_path := _own_id_doc(p_actor, p_doc_path, 'แนบรูปบัตรนักศึกษา');

  insert into verification_requests (user_id, kind, student_id, doc_paths)
  values (p_actor, 'student_card', v_sid, array[v_path])
  returning id into v_id;
  update accounts set student_id = v_sid, student_card = 'pending', updated_at = now() where user_id = p_actor;
  perform _notify_admins_verification(p_actor, 'student_card');
  return v_id;
end $$;

-- คนนอก: เลขบัตรประชาชน 13 หลัก + รูปบัตร + เซลฟี่คู่บัตร + ยินยอม (FR-27)
-- เก็บเลขบัตรแค่ 4 หลักท้าย (NFR-05)
create or replace function public.submit_id_card(p_actor uuid, p_id_number text, p_card_path text, p_selfie_path text, p_consent boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  a accounts;
  v_digits text := regexp_replace(coalesce(p_id_number, ''), '[^0-9]', '', 'g');
  v_card text;
  v_selfie text;
  v_id text;
begin
  perform _require(p_actor);
  select * into a from accounts where user_id = p_actor for update;
  if not found then raise exception 'กรุณาเข้าสู่ระบบก่อน'; end if;
  if a.type = 'kmutt' then raise exception 'บัญชี มจธ. ยืนยันตัวตนด้วยบัตรนักศึกษา'; end if;
  if a.id_card = 'approved' then raise exception 'บัตรประชาชนผ่านการตรวจแล้ว'; end if;
  if a.id_card = 'pending' then raise exception 'บัตรประชาชนรอตรวจอยู่ รอแอดมินสักครู่'; end if;
  if not coalesce(p_consent, false) then raise exception 'ต้องยินยอมให้ตรวจข้อมูลบัตรก่อน'; end if;
  if not _thai_id_valid(v_digits) then raise exception 'เลขบัตรประชาชนไม่ถูกต้อง'; end if;
  if coalesce(trim(p_card_path), '') = '' or coalesce(trim(p_selfie_path), '') = '' then
    raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตร';
  end if;
  v_card := _own_id_doc(p_actor, p_card_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  v_selfie := _own_id_doc(p_actor, p_selfie_path, 'แนบรูปบัตรและรูปถ่ายคู่บัตร');
  if v_card = v_selfie then raise exception 'แนบรูปบัตรและรูปถ่ายคู่บัตรแยกกัน'; end if;

  insert into verification_requests (user_id, kind, id_last4, doc_paths)
  values (p_actor, 'id_card', right(v_digits, 4), array[v_card, v_selfie])
  returning id into v_id;
  update accounts set id_card = 'pending', consent_at = now(), updated_at = now() where user_id = p_actor;
  perform _notify_admins_verification(p_actor, 'id_card');
  return v_id;
end $$;

-- แอดมินอนุมัติ/ปฏิเสธ (ปฏิเสธต้องมีเหตุผล) → คืน {docPaths} ให้ server ลบไฟล์ใน bucket id-docs
create or replace function public.review_verification(p_actor uuid, p_request text, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_paths text[];
begin
  perform _require(p_actor, 'admin');
  if p_approve is null then raise exception 'เลือกผลการตรวจ'; end if;
  if not p_approve and coalesce(trim(p_reason), '') = '' then raise exception 'ระบุเหตุผลที่ไม่ผ่าน'; end if;
  if char_length(coalesce(p_reason, '')) > 300 then raise exception 'เหตุผลยาวเกิน 300 ตัวอักษร'; end if;
  v_paths := _apply_verification(p_request, p_approve, p_actor, p_reason);
  return jsonb_build_object('docPaths', to_jsonb(coalesce(v_paths, '{}'::text[])));
end $$;

-- DEMO: อนุมัติเอกสารที่รอตรวจของตัวเองแทนแอดมิน (เปิดเฉพาะเมื่อ ALLOW_DEMO_RPC=true)
create or replace function public.demo_approve_verification(p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_req text;
  v_paths text[] := '{}';
  v_changed boolean := false;
begin
  perform _require(p_actor);
  for v_req in
    select id from verification_requests where user_id = p_actor and status = 'pending' order by submitted_at
  loop
    v_paths := v_paths || _apply_verification(v_req, true, null, 'DEMO: อนุมัติแทนแอดมิน');
    v_changed := true;
  end loop;

  -- บัญชีที่สถานะรอตรวจแต่ไม่มีแถวคำขอ (เช่น ข้อมูลตัวอย่าง)
  update accounts set
    student_card = case when student_card = 'pending' then 'approved' else student_card end,
    id_card = case when id_card = 'pending' then 'approved' else id_card end,
    updated_at = now()
  where user_id = p_actor and (student_card = 'pending' or id_card = 'pending');
  if found then
    v_changed := true;
    update profiles p set verified = coalesce((
      select case when a.type = 'kmutt' then a.email_verified and a.student_card = 'approved'
                  else a.id_card = 'approved' end
      from accounts a where a.user_id = p.id), false)
    where p.id = p_actor;
    if not exists (select 1 from notifications where user_id = p_actor and title = 'ยืนยันตัวตนสำเร็จ' and at > now() - interval '5 seconds') then
      perform _notify(p_actor, 'ยืนยันตัวตนสำเร็จ', 'เอกสารผ่านการตรวจแล้ว ใช้งานได้เต็มที่', '/profile', 'system');
    end if;
  end if;
  return jsonb_build_object('docPaths', to_jsonb(v_paths), 'changed', v_changed);
end $$;
