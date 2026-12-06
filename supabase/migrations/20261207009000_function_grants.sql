-- Waddle · migration สุดท้าย: สิทธิ์เรียกฟังก์ชัน (รันหลังทุกไฟล์ที่สร้างฟังก์ชัน — เพิ่มไฟล์ใหม่ให้เลขน้อยกว่านี้)
-- 1) ไม่มีใครเรียกฟังก์ชันใน public ได้เลย ยกเว้น service_role (= /api/rpc ฝั่งเซิร์ฟเวอร์)
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- 2) ตัวช่วยที่ RLS และวิวต้องใช้ ต้องเรียกได้ในสิทธิ์ของคนที่อ่าน
grant execute on function
  public.can_request(uuid), public.can_run(uuid), public.can_sell(uuid), public.is_admin(uuid),
  public.is_thread_member(text), public.is_blocked_between(uuid, uuid),
  public.has_offer_on(text), public.owns_request(text)
to anon, authenticated;
