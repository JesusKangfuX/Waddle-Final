-- D-126: เวลาเปิด-ปิดร้าน "ลุงชิคกี้" (โรงอาหารหอหญิง) เดิม 00:00–02:00 น. (พิมพ์ผิดจากข้อมูลตั้งต้น) → 07:00–20:30 น.
-- แก้ทั้งแถวปัจจุบัน และข้อมูลตั้งต้นใน demo_reset() (ไม่งั้นกดเริ่มข้อมูลเดโมใหม่แล้วเวลาผิดกลับมา)

update public.stores set open_hours = '07:00–20:30 น.' where id = 'mh-female-dorm-04';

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

select pg_temp.patch('public.demo_reset()',
  $o$('mh-female-dorm-04', 'ลุงชิคกี้', 'noodle', 'สปาเก็ตตี้ไวท์ซอส · ข้าวไข่ และอีกหลายเมนู', 'โรงอาหารหอหญิง', 0, 0, 12, 10, 200, true, '00:00–02:00 น.',$o$,
  $n$('mh-female-dorm-04', 'ลุงชิคกี้', 'noodle', 'สปาเก็ตตี้ไวท์ซอส · ข้าวไข่ และอีกหลายเมนู', 'โรงอาหารหอหญิง', 0, 0, 12, 10, 200, true, '07:00–20:30 น.',$n$);

-- R-35: ลบฟังก์ชันชั่วคราวทิ้ง (supabase db push ลงทุกไฟล์ในการเชื่อมต่อเดียว)
drop function if exists pg_temp.patch(regprocedure, text, text);
