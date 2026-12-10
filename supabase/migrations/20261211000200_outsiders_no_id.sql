-- D-123: บุคคลทั่วไปไม่ต้องยืนยันบัตรประชาชน/พาสปอร์ตแล้ว — สมัคร (อีเมล + รหัสผ่าน หรือ Google) แล้วจ้าง/ทักแชทได้ทันที
-- ยังรับงานและเปิดร้านไม่ได้ (เฉพาะคน มจธ. ที่ยืนยันบัตรนักศึกษา) · ไม่ได้ป้าย "ยืนยันแล้ว" (profiles.verified คงเดิม)
-- ตาราง/ฟังก์ชันบัตรประชาชนเก็บไว้ (ไม่มีหน้าจอเรียกแล้ว) เพื่อไม่ให้ข้อมูลเก่าพัง
create or replace function public.can_request(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when a.type = 'kmutt' then a.email_verified else true end
    from accounts a where a.user_id = p_user), false)
$$;
revoke execute on function public.can_request(uuid) from public, anon, authenticated;
grant execute on function public.can_request(uuid) to service_role;
