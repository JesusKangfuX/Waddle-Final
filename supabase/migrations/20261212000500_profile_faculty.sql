-- แก้คณะ/ชั้นปีเองได้ในหน้าแก้ไขโปรไฟล์ (D-129)
--   คน มจธ. = เลือกคณะจากรายการ (+ ป.โท/ป.เอก ต่อท้ายในวงเล็บ) · ชั้นปี 1–6 หรือไม่ระบุ
--   บุคคลทั่วไป = "บุคคลทั่วไป" คงเสมอ แก้ได้เฉพาะคำบอกสั้น ๆ ต่อท้าย (≤ 40 ตัว)
--   รายการคณะต้องตรงกับ lib/faculties.ts

create or replace function public.set_my_faculty(p_actor uuid, p_faculty text, p_year integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_type text;
  v text := regexp_replace(btrim(coalesce(p_faculty, '')), '\s+', ' ', 'g');
  v_base text;
  v_note text;
  v_list text[] := array[
    'คณะวิศวกรรมศาสตร์', 'คณะวิทยาศาสตร์', 'คณะครุศาสตร์อุตสาหกรรมและเทคโนโลยี', 'คณะเทคโนโลยีสารสนเทศ',
    'คณะสถาปัตยกรรมศาสตร์และการออกแบบ', 'คณะศิลปศาสตร์', 'คณะพลังงานสิ่งแวดล้อมและวัสดุ', 'คณะทรัพยากรชีวภาพและเทคโนโลยี',
    'บัณฑิตวิทยาลัยการจัดการและนวัตกรรม', 'บัณฑิตวิทยาลัยร่วมด้านพลังงานและสิ่งแวดล้อม', 'สถาบันวิทยาการหุ่นยนต์ภาคสนาม'];
begin
  perform _require(p_actor);
  select type into v_type from accounts where user_id = p_actor;
  if v_type = 'kmutt' then
    v_base := regexp_replace(v, '\s*\((ป\.โท|ป\.เอก)\)$', '');
    if not (v_base = any (v_list)) then raise exception 'เลือกคณะจากรายการ'; end if;
    if v <> v_base and p_year is not null then raise exception 'ป.โท/ป.เอก ไม่ต้องระบุชั้นปี'; end if;
    if p_year is not null and (p_year < 1 or p_year > 6) then raise exception 'ชั้นปี 1–6 หรือไม่ระบุ'; end if;
    update profiles set faculty = v, year = p_year where id = p_actor;
  else
    v_note := btrim(regexp_replace(v, '^บุคคลทั่วไป\s*·?\s*', ''));
    if char_length(v_note) > 40 then raise exception 'คำบอกสั้น ๆ ไม่เกิน 40 ตัวอักษร'; end if;
    update profiles set faculty = 'บุคคลทั่วไป' || coalesce(' · ' || nullif(v_note, ''), ''), year = null where id = p_actor;
  end if;
end $$;

revoke all on function public.set_my_faculty(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.set_my_faculty(uuid, text, integer) to service_role;
