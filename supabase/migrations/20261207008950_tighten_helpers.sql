-- Waddle · ปิดช่องที่ตัวตรวจความปลอดภัยของ Supabase เจอหลังลงครบ (รันก่อน 9000)
-- 1) ฟังก์ชันคำนวณล้วน ๆ ยังไม่ได้ล็อก search_path
alter function public._goose_level(integer) set search_path = '';
alter function public._squish(text) set search_path = '';
alter function public._is_own_storage_ref(text, text, uuid) set search_path = '';
alter function public._request_category_name(text) set search_path = '';
alter function public._voice_length(integer) set search_path = '';
alter function public._demo_bot(text) set search_path = '';
alter function public._thai_id_valid(text) set search_path = '';

-- 2) ตัวช่วยที่ไม่มี RLS ตัวไหนใช้ ไม่ต้องให้ใครเรียกผ่าน /rest/v1/rpc
--    (is_blocked_between เปิดไว้จะทำให้ใครก็เช็กได้ว่าใครบล็อกใคร · can_* บอกสถานะยืนยันตัวตนของคนอื่น)
revoke execute on function public.can_request(uuid), public.can_run(uuid), public.can_sell(uuid),
  public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

-- 3) ตัวช่วยที่ RLS ใช้ เปิดเฉพาะคนที่ล็อกอิน (คนที่ยังไม่ล็อกอินไม่ได้อ่านตารางที่ใช้ตัวช่วยนี้อยู่แล้ว)
revoke execute on function public.is_admin(uuid), public.is_thread_member(text),
  public.has_offer_on(text), public.owns_request(text) from public, anon;
