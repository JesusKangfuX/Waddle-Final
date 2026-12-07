-- Waddle · migration สุดท้าย: สิทธิ์เรียกฟังก์ชัน (รันหลังทุกไฟล์ที่สร้างฟังก์ชัน — เพิ่มไฟล์ใหม่ให้เลขน้อยกว่านี้)
-- 1) ไม่มีใครเรียกฟังก์ชันใน public ได้เลย ยกเว้น service_role (= /api/rpc ฝั่งเซิร์ฟเวอร์)
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- 2) ตัวช่วยที่นโยบาย RLS ต้องเรียกในสิทธิ์ของคนที่อ่าน (เฉพาะคนที่ล็อกอิน)
--    ตัวอื่น (can_request, can_run, can_sell, is_blocked_between) ใช้ภายในฟังก์ชัน security definer เท่านั้น
grant execute on function
  public.is_admin(uuid), public.is_thread_member(text), public.has_offer_on(text), public.owns_request(text)
to authenticated;

-- 3) ฟังก์ชันที่วิวอ่านด้วยสิทธิ์ของคนอ่าน: user_summary_view.phone (migration 8980) — คืน null ถ้าไม่ใช่คู่งานที่จ่ายแล้ว
grant execute on function public.counterpart_phone(uuid) to anon, authenticated;
