-- บัญชีแอดมินเดโม (admin.demo@mail.kmutt.ac.th · 00000000-0000-4000-8000-000000000010) เห็นได้ทั้ง 2 ฝั่ง
-- ฝั่งผู้จ้าง/คนฝาก: ฝากซื้อที่กำลังทำ · ฝากงานที่รอคนรับ · จ้างฟรีแลนซ์ (จ่ายแล้ว) · ขอใบเสนอราคาที่รอคำตอบ
-- ฝั่งผู้ขาย/คนรับงาน: บริการฟรีแลนซ์ของตัวเอง · ลูกค้าขอใบเสนอราคาเข้ามา · งานฟรีแลนซ์ที่ลูกค้าจ่ายแล้ว · งานหิ้วที่กำลังทำ
-- สร้างผ่าน RPC จริงทั้งหมด (สถานะ ห้องแชท แจ้งเตือน เงินพักกลาง ตรงกับที่แอปสร้าง)
-- demo_reset() เรียกฟังก์ชันนี้ท้ายสุดทุกครั้ง (supabase/seed/generate-seed.ts)

create or replace function public.demo_admin_both_sides()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_admin constant uuid := '00000000-0000-4000-8000-000000000010';
  v_fah constant uuid := '00000000-0000-4000-8000-000000000001';
  v_ton constant uuid := '00000000-0000-4000-8000-000000000002';
  v_may constant uuid := '00000000-0000-4000-8000-000000000003';
  v_gig_seller uuid; v_task text; v_room text; v_quote text; v_gig text; v_min integer;
begin
  if not exists (select 1 from profiles where id = v_admin) then return; end if;

  /* ---------- ฝั่งผู้จ้าง / คนฝาก ---------- */
  -- ฝากซื้อของ: ต้นรับ จ่ายแล้ว กำลังทำ (ดูหน้าติดตามงาน + แชท)
  v_task := create_task(v_admin, 'custom', 'ฝากซื้อสมุดกับปากกาที่สหกรณ์', '{"label":"สหกรณ์ มจธ."}',
    '{"label":"หน้าหอสมุด","pointId":"pp-library"}', '[{"name":"สมุดเล็คเชอร์","qty":2,"price":25},{"name":"ปากกาน้ำเงิน","qty":2,"price":10}]',
    20, 'ขอสมุดปกสีฟ้า', null, null, null, null, null, null, null, 'buy');
  perform accept_job(v_ton, v_task);
  perform pay_task(v_admin, v_task);
  perform start_job(v_ton, v_task);
  -- ฝากงานที่ยังรอคนรับ
  perform create_task(v_admin, 'custom', 'ช่วยต่อคิวลงทะเบียนเรียนที่อาคารเรียนรวม', '{"label":"อาคารเรียนรวม"}',
    '{"label":"อาคารเรียนรวม"}', '[]', 30, 'ต่อคิวให้ถึงช่วงบ่าย', null, null, null, null, null, null, null, 'queue');

  -- จ้างฟรีแลนซ์: ขอใบเสนอราคา → ฟรีแลนซ์เสนอ → ตกลงจ้าง → จ่ายแล้ว (รอฟรีแลนซ์เริ่มงาน)
  select owner_id, min_price into v_gig_seller, v_min from gigs where id = 'g-logo';
  if v_gig_seller is not null and v_gig_seller <> v_admin then
    v_room := request_quote(v_admin, 'g-logo', jsonb_build_object('detail', 'อยากได้โลโก้ทีม Waddle เป็นรูปห่านน่ารัก ใช้ทำสติกเกอร์',
      'dueDays', 7, 'budget', v_min + 400, 'mode', 'online'));
    v_quote := send_quote(v_gig_seller, v_room, jsonb_build_object('title', 'โลโก้ทีม Waddle', 'scope', 'ร่าง 2 แบบ · ไฟล์ PNG + AI',
      'price', v_min + 200, 'days', 5, 'revisions', 0));
    v_task := accept_quote(v_admin, v_quote);
    perform pay_task(v_admin, v_task);
  end if;
  -- ขอใบเสนอราคาอีกงาน (รอฟรีแลนซ์ตอบ)
  if exists (select 1 from gigs where id = 'g-photo' and owner_id <> v_admin) then
    perform request_quote(v_admin, 'g-photo', jsonb_build_object('detail', 'ถ่ายรูปทีมสำหรับโปสเตอร์นำเสนอโครงงาน 1 ชั่วโมง',
      'dueDays', 5, 'mode', 'onsite', 'place', 'หน้าอาคารเรียนรวม'));
  end if;

  /* ---------- ฝั่งผู้ขาย / คนรับงาน ---------- */
  v_gig := create_gig(v_admin, jsonb_build_object(
    'category', 'design', 'title', 'ออกแบบสไลด์นำเสนอโครงงาน', 'summary', 'สไลด์สวย อ่านง่าย พร้อมไฟล์แก้ไขได้',
    'description', 'ส่งร่างภายใน 2 วัน แก้ได้ไม่จำกัดจนกว่าจะพอใจ', 'mode', 'online', 'emoji', '📊', 'tone', 'sky',
    'minPrice', 300, 'days', 3, 'tags', jsonb_build_array('สไลด์', 'Canva', 'PowerPoint'),
    'includes', jsonb_build_array('สไลด์ไม่เกิน 15 หน้า', 'ไฟล์ PPTX + PDF', 'ไอคอนและภาพประกอบ'),
    'portfolio', jsonb_build_array(jsonb_build_object('title', 'สไลด์นำเสนอค่ายวิศวะ', 'caption', '12 หน้า · Canva', 'emoji', '🏕️', 'tone', 'grass', 'price', 450))));
  -- ลูกค้า (ฟ้า) ขอใบเสนอราคา → แอดมินมีคำขอรอตอบในแชท
  perform request_quote(v_fah, v_gig, jsonb_build_object('detail', 'สไลด์นำเสนอโปรเจกต์จบ 10 หน้า โทนสีส้มขาว ส่งศุกร์นี้',
    'dueDays', 4, 'budget', 500, 'mode', 'online'));
  -- ลูกค้า (เมย์) ตกลงจ้างแล้วจ่ายแล้ว → แอดมินมีงานฟรีแลนซ์ที่ต้องเริ่ม
  v_room := request_quote(v_may, v_gig, jsonb_build_object('detail', 'สไลด์สรุปงานวิจัยสำหรับสอบหัวข้อ 8 หน้า',
    'dueDays', 6, 'mode', 'online'));
  v_quote := send_quote(v_admin, v_room, jsonb_build_object('title', 'สไลด์สรุปงานวิจัย', 'scope', '8 หน้า · ไฟล์ PPTX + PDF',
    'price', 400, 'days', 4, 'revisions', 0));
  v_task := accept_quote(v_may, v_quote);
  perform pay_task(v_may, v_task);

  -- งานหิ้วในมอ: แอดมินรับงานของฟ้า ฟ้าจ่ายแล้ว กำลังทำ
  v_task := create_task(v_fah, 'custom', 'ฝากซื้อน้ำดื่มแพ็ก 6 ขวด', '{"label":"เซเว่น หน้ามอ"}', '{"label":"หอพักนักศึกษา"}',
    '[{"name":"น้ำดื่ม 6 ขวด","qty":1,"price":45}]', 25, null, null, null, null, null, null, null, null, 'buy');
  perform accept_job(v_admin, v_task);
  perform pay_task(v_fah, v_task);
  perform start_job(v_admin, v_task);

  -- เหรียญต้อนรับ (หน้ารางวัล)
  insert into coin_entries (user_id, label, amount, kind) values (v_admin, 'โบนัสต้อนรับ (ตัวอย่าง)', 420, 'seed');
end $$;

revoke all on function public.demo_admin_both_sides() from public, anon, authenticated;
grant execute on function public.demo_admin_both_sides() to service_role;
