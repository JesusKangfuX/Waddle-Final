-- D-133 · บุคคลทั่วไป (accounts.type = 'external') ใช้บริการในมอได้แล้ว:
--   ฝากงานในมอ (create_task) · ขอยืมของ (create_request) · สั่งอาหาร/ร้านนักศึกษา/ซื้อของตลาด (checkout_cart)
--   สร้างกิจกรรม (create_activity) · ลงประกาศของหาย/เจอของ (create_lost_found)
-- ยังเฉพาะคน มจธ. ที่ยืนยันบัตรแล้วเหมือนเดิม: รับงาน · ลงขาย · เปิดร้าน (can_run / can_sell)
--
-- วิธีแก้: ตัดบรรทัด `perform _campus_only(p_actor);` ออกจาก 5 ฟังก์ชันข้างบน (ฟังก์ชัน _campus_only เก็บไว้ ไม่มีใครเรียกแล้ว)
-- รันซ้ำได้ · ตัด \r ก่อนเทียบ (คัดลอกจาก Windows แล้วไฟล์เป็น CRLF)

do $outsider$
declare
  fns text[] := array[
    'public.create_task(uuid,text,text,jsonb,jsonb,jsonb,integer,text,integer,text,jsonb,jsonb,jsonb,jsonb,integer,text,jsonb)',
    'public.checkout_cart(uuid,text,integer,text)',
    'public.create_request(uuid,text,text,text,jsonb,text,integer)',
    'public.create_activity(uuid,text,text,timestamptz,text,integer,text,jsonb)',
    'public.create_lost_found(uuid,text,text,text,text,boolean,text)'
  ];
  f text;
  d text;
  n text;
begin
  foreach f in array fns loop
    d := replace(pg_get_functiondef(f::regprocedure), E'\r', '');
    n := regexp_replace(d, '\n[ \t]*perform _campus_only\(p_actor\);[ \t]*', '', 'g');
    if n <> d then execute n; end if;
    if position('_campus_only(' in replace(pg_get_functiondef(f::regprocedure), E'\r', '')) > 0 then
      raise exception 'D-133: ยังเหลือ _campus_only ใน %', f;
    end if;
  end loop;
end $outsider$;

comment on function public._campus_only(uuid) is 'ไม่ได้ใช้แล้วตั้งแต่ D-133 (บุคคลทั่วไปใช้บริการในมอได้) · เก็บไว้เผื่ออ้างอิง';
