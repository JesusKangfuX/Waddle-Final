-- ทดสอบ migration 660: หน้าร้าน ติดตาม รีวิวโปรไฟล์ กิจกรรม ของหาย ห่าน และตัวช่วยเดโม
-- ต้องโหลด seed (บอทเดโม ต้น/เมย์/แบงก์/นัท) — รันผ่าน supabase/tests/run.sh
\set ON_ERROR_STOP 1

create function pg_temp.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'ASSERT FAILED: %', msg; end if;
end $$;

create function pg_temp.fails(cmd text, needle text) returns void language plpgsql as $$
begin
  execute cmd;
  raise exception 'ASSERT FAILED: expected error containing "%" from: %', needle, cmd;
exception when others then
  if position('ASSERT FAILED' in sqlerrm) > 0 then raise; end if;
  if position(needle in sqlerrm) = 0 then
    raise exception 'ASSERT FAILED: expected "%" but got "%" from: %', needle, sqlerrm, cmd;
  end if;
end $$;

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  perform set_config('role', 'authenticated', false);
end $$;
create function pg_temp.as_admin_db() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', false);
  perform set_config('request.jwt.claim.sub', '', false);
end $$;

-- S1 = คน มจธ. ผู้ขาย (บัตรผ่าน) · S2 = คน มจธ. (บัตรผ่าน) · S3 = คน มจธ. ยืนยันอีเมล · X = คนนอกดูอย่างเดียว
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('55555555-0000-4000-8000-000000000001', 'seller.s1@mail.kmutt.ac.th', now(), '{"name":"ร้านเอส1"}'),
  ('55555555-0000-4000-8000-000000000002', 'fan.s2@mail.kmutt.ac.th', now(), '{"name":"แฟนเอส2"}'),
  ('55555555-0000-4000-8000-000000000003', 'third.s3@mail.kmutt.ac.th', now(), '{"name":"คนที่สาม"}'),
  ('55555555-0000-4000-8000-000000000004', 'outsider.x@gmail.com', now(), '{"name":"คนนอก"}');
update accounts set student_card = 'approved'
  where user_id in ('55555555-0000-4000-8000-000000000001', '55555555-0000-4000-8000-000000000002');

\set S1 '''55555555-0000-4000-8000-000000000001'''
\set S2 '''55555555-0000-4000-8000-000000000002'''
\set S3 '''55555555-0000-4000-8000-000000000003'''
\set X '''55555555-0000-4000-8000-000000000004'''
-- D-123: คนนอกจ้างได้ทันที → ด่าน "ยืนยันตัวตนก่อน" ทดสอบด้วยคน มจธ. ที่ยังไม่ยืนยันอีเมล
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values ('55555555-0000-4000-8000-000000000099', 'unverified.55@mail.kmutt.ac.th', null, '{"name":"ยังไม่ยืนยัน"}');
\set U '''55555555-0000-4000-8000-000000000099'''
\set TON '''00000000-0000-4000-8000-000000000002'''
\set MAY '''00000000-0000-4000-8000-000000000003'''

select pg_temp.ok(can_run(:TON) and can_request(:MAY), 'seed bots present and verified');

-- ของของ S1: ร้าน + สินค้า 2 ชิ้น + ประกาศ 8 ชิ้น (รวม 10) · ประกาศของ S2 1 ชิ้น
insert into stores (id, name, category, owner_id, delivery, pickup_point_id, location)
  values ('st-s1', 'ร้านทดสอบเอส1', 'dessert', :S1, 'pickup', 'pp-library', 'ร้านนักศึกษา');
insert into menu_items (id, store_id, name, price, stock, art) values
  ('m-s1a', 'st-s1', 'คุกกี้ทดสอบ', 30, 5, 'dessert'),
  ('m-s1b', 'st-s1', 'บราวนี่ทดสอบ', 40, null, 'dessert');
insert into listings (id, seller_id, title, price, condition, category, sold_count)
  select 'l-s1' || n, :S1, 'สมุดทดสอบ ' || n, 20, 'new', 'stationery', n from generate_series(1, 8) n;
insert into listings (id, seller_id, title, price, condition, category) values ('l-s2a', :S2, 'ของคนอื่น', 20, 'new', 'other');

/* ---------- หน้าร้าน ---------- */
select pg_temp.fails(format('select update_storefront(%L, %L, p_headline => %L)', :S1, 'orange', repeat('ก', 41)), 'ไม่เกิน 40');
select pg_temp.fails(format('select update_storefront(%L, %L, p_bio => %L)', :S1, 'orange', repeat('ก', 161)), 'ไม่เกิน 160');
select pg_temp.fails(format('select update_storefront(%L, %L)', :S1, 'black'), 'เลือกธีม');
select pg_temp.fails(format('select update_storefront(%L, %L, p_pinned_ids => %L)', :S1, 'pink', '{l-s11,l-s12,l-s13,m-s1a}'), 'สูงสุด 3 ชิ้น');
select pg_temp.fails(format('select update_storefront(%L, %L, p_sections => %L)', :S1, 'pink',
  '{"l-s11":"หมวดที่ยาวมากเกินยี่สิบตัวอักษรแน่นอนเลย"}'), 'ยาวเกิน 20');
select pg_temp.fails(format('select update_storefront(%L, %L, p_sections => %L::jsonb)', :S1, 'pink',
  (select jsonb_object_agg(id, 'หมวด ' || row_number) from (select id, row_number() over (order by id) from listings where seller_id = :S1
   union all select 'm-s1a', 99) x)::text), 'สูงสุด 8 หมวด');
select pg_temp.fails(format('select update_storefront(%L, %L, p_banner_image => %L)', :S1, 'pink', :S2 || '/banner.jpg'), 'แบนเนอร์');
select pg_temp.fails(format('select update_storefront(%L, %L)', :U, 'pink'), 'ยืนยันตัวตนก่อนฝากงาน');

-- บันทึกจริง: ปักหมุดของคนอื่นถูกตัดทิ้ง · ซ้ำถูกรวม · หมวดของคนอื่นถูกตัด · bio ไปอยู่ใน profiles
select update_storefront(:S1, 'mint', :S1 || '/banner.jpg', '  ร้าน   สมุดทำมือ  ', '{l-s11,l-s2a,l-s11,m-s1a}', 'ทำสมุดเอง', '{"l-s11":" สมุด ","l-s2a":"แอบใส่"}');
select pg_temp.ok((select theme = 'mint' and headline = 'ร้าน สมุดทำมือ' and pinned_ids = '{l-s11,m-s1a}'
  and banner_image = '55555555-0000-4000-8000-000000000001/banner.jpg' and sections = '{"l-s11":"สมุด"}'::jsonb
  from storefronts where user_id = :S1), 'storefront saved and sanitized');
select pg_temp.ok((select bio = 'ทำสมุดเอง' from profiles where id = :S1), 'bio saved to profile');
-- ไม่ส่งแบนเนอร์ = คงเดิม · ไม่ส่งหมวด = คงเดิม · null = ลบแบนเนอร์
select update_storefront(:S1, 'sun', p_headline => 'ใหม่');
select pg_temp.ok((select banner_image is not null and sections = '{"l-s11":"สมุด"}'::jsonb and pinned_ids = '{}' from storefronts where user_id = :S1), 'omitted banner/sections kept');
select update_storefront(:S1, 'sun', null, 'ใหม่');
select pg_temp.ok((select banner_image is null from storefronts where user_id = :S1), 'null banner clears');
select update_storefront(:S1, 'sun', 'https://abc.supabase.co/storage/v1/object/public/banners/' || :S1 || '/b.png', 'ใหม่');
select pg_temp.ok((select banner_image like 'https://%' from storefronts where user_id = :S1), 'own public banner URL ok');

/* ---------- ติดตาม + ร้านลงของใหม่ ---------- */
select pg_temp.fails(format('select set_follow(%L, %L, true)', :S1, :S1), 'ติดตามตัวเองไม่ได้');
select set_follow(:S2, :S1, true);
select set_follow(:S2, :S1, true);
select pg_temp.ok((select count(*) = 1 from follows where follower_id = :S2 and followee_id = :S1), 'follow idempotent');
select pg_temp.fails(format('select demo_seller_post_new(%L, %L)', :S1, :S1), 'ใช้กับร้านของคนอื่น');
create temp table ids (k text primary key, v text);
grant all on ids to authenticated;
-- D-130 (B-07): บัญชีจริงถูกจำลองลงของในชื่อไม่ได้ · ใช้ได้เฉพาะร้านของบัญชีตัวอย่าง
select pg_temp.fails(format('select demo_seller_post_new(%L, %L)', :S3, :S1), 'บัญชีตัวอย่าง');
select pg_temp.ok(not exists (select 1 from notifications where user_id = :S2 and title like 'ของใหม่จาก%'), 'no spam for real seller followers');
select set_follow(:S2, '00000000-0000-4000-8000-000000000001', true);
insert into ids values ('newl', demo_seller_post_new(:S3, '00000000-0000-4000-8000-000000000001'));
select pg_temp.ok((select seller_id = '00000000-0000-4000-8000-000000000001' and status = 'available'
  from listings where id = (select v from ids where k = 'newl')), 'demo listing created for demo seller');
select pg_temp.ok(exists (select 1 from notifications where user_id = :S2 and title like 'ของใหม่จาก %'
  and href = '/market/' || (select v from ids where k = 'newl')), 'follower notified');
select set_follow(:S2, '00000000-0000-4000-8000-000000000001', false);
select pg_temp.ok(not exists (select 1 from notifications where user_id = :S3 and title like 'ของใหม่จาก%'), 'non-follower not notified');
select set_follow(:S2, :S1, false);
select pg_temp.ok(not exists (select 1 from follows where follower_id = :S2), 'unfollow');
insert into user_blocks (user_id, blocked_id) values (:S2, :S3);
select pg_temp.fails(format('select set_follow(%L, %L, true)', :S2, :S3), 'ปลดบล็อกก่อน');

/* ---------- รูปโปรไฟล์ ---------- */
select set_my_avatar(:S1, 'preset:goose-sky');
select pg_temp.ok((select avatar = 'preset:goose-sky' from profiles where id = :S1), 'preset avatar');
select pg_temp.fails(format('select set_my_avatar(%L, %L)', :S1, 'preset:dragon'), 'รูปโปรไฟล์ไม่ถูกต้อง');
select pg_temp.fails(format('select set_my_avatar(%L, %L)', :S1, :S2 || '/a.jpg'), 'รูปโปรไฟล์ไม่ถูกต้อง');
select pg_temp.fails(format('select set_my_avatar(%L, %L)', :S1, :S1 || '/../x.jpg'), 'รูปโปรไฟล์ไม่ถูกต้อง');
select set_my_avatar(:S1, 'avatars/' || :S1 || '/me.jpg');
select set_my_avatar(:S1, null);
select pg_temp.ok((select avatar is null from profiles where id = :S1), 'avatar cleared');

/* ---------- รีวิวโปรไฟล์ ---------- */
select pg_temp.fails(format('select submit_profile_review(%L, %L, 5, %L)', :S1, :S1, 'ดีมากเลย'), 'รีวิวตัวเองไม่ได้');
select pg_temp.fails(format('select submit_profile_review(%L, %L, 5, %L)', :U, :S1, 'ดีมากเลย'), 'ยืนยันตัวตนก่อนฝากงาน');
-- B-127: รีวิวได้เฉพาะคนที่เคยซื้อขาย/ทำงานด้วยกัน → ก่อนคุยเรื่องสินค้ากันต้องถูกปฏิเสธ
select pg_temp.fails(format('select submit_profile_review(%L, %L, 5, %L)', :S2, :S1, 'ดีมากเลย'), 'เคยซื้อขายหรือทำงานด้วยกัน');
-- S2 ทักแชทถามสินค้าของ S1 (ห้องแชทสินค้า) → รีวิวได้
insert into chat_threads (id, listing_id, title) values ('th-s1s2', (select id from listings where seller_id = :S1 order by id limit 1), 'คุยเรื่องสินค้า');
insert into thread_members (thread_id, user_id, last_read_at) values ('th-s1s2', :S1, now()), ('th-s1s2', :S2, now());
select pg_temp.fails(format('select submit_profile_review(%L, %L, 6, %L)', :S2, :S1, 'ดีมากเลย'), 'เลือกดาว');
select pg_temp.fails(format('select submit_profile_review(%L, %L, 5, %L)', :S2, :S1, 'ดี'), 'อย่างน้อย 4');
select submit_profile_review(:S2, :S1, 4, 'อร่อยดีครับ', '{ของดีตรงปก,อร่อย}');
select submit_profile_review(:S2, :S1, 5, 'อร่อยมากครับ', '{a,b,c,d,e,f}');
select pg_temp.ok((select count(*) = 1 and min(rating) = 5 and min(comment) = 'อร่อยมากครับ' and max(cardinality(tags)) = 4
  from profile_reviews where to_id = :S1 and from_id = :S2), 'review upsert, tags capped');

/* ---------- กิจกรรม ---------- */
select pg_temp.fails(format('select create_activity(%L, %L, %L, now() - interval %L, %L, 4)', :S1, 'วิ่งเช้า', 'exercise', '1 day', 'โรงยิม'), 'ยังไม่ผ่านไป');
select pg_temp.fails(format('select create_activity(%L, %L, %L, now() + interval %L, %L, 60)', :S1, 'วิ่งเช้า', 'exercise', '1 day', 'โรงยิม'), '2–50');
insert into ids values ('act', create_activity(:S1, 'วิ่งเช้า', 'exercise', now() + interval '1 day', 'โรงยิม', 2, 'วิ่งเบา ๆ'));
select pg_temp.ok((select count(*) = 1 from activity_participants where activity_id = (select v from ids where k = 'act') and user_id = :S1), 'host joins own activity');
select join_activity(:S2, (select v from ids where k = 'act'));
select join_activity(:S2, (select v from ids where k = 'act'));
select pg_temp.fails(format('select join_activity(%L, %L)', :S3, (select v from ids where k = 'act')), 'กิจกรรมนี้เต็มแล้ว');
select leave_activity(:S2, (select v from ids where k = 'act'));
select join_activity(:S3, (select v from ids where k = 'act'));
select pg_temp.ok((select count(*) = 2 from activity_participants where activity_id = (select v from ids where k = 'act')), 'capacity respected after leave');

/* ---------- ของหาย ---------- */
insert into ids values ('lf', create_lost_found(:S1, 'lost', 'กุญแจห่าน', 'หายแถวโรงยิม', 'โรงยิม', false, 'key'));
select pg_temp.fails(format('select resolve_lost_found(%L, %L)', :S2, (select v from ids where k = 'lf')), 'เฉพาะโพสต์ของคุณ');
select resolve_lost_found(:S1, (select v from ids where k = 'lf'));
select pg_temp.ok((select status = 'resolved' from lost_found where id = (select v from ids where k = 'lf')), 'resolved by poster');
select pg_temp.fails(format('select create_lost_found(%L, %L, %L, %L, %L)', :U, 'lost', 'บัตร', '', ''), 'ยืนยันตัวตนก่อนฝากงาน');

/* ---------- ห่าน ---------- */
-- ปุ่มเร่งห่านใช้ได้เฉพาะบัญชีตัวอย่าง (บัญชีจริงโตตามงานจริง) → ทดสอบกับบัญชีตัวอย่าง "ฟ้า" ที่ตั้งนับใหม่จาก 0
select pg_temp.fails(format('select bump_goose(%L, %L, 3)', :S1, 'user'), 'เฉพาะบัญชีตัวอย่าง');
update profiles set requests_done = 0, ant_jobs_done = 0 where id = '00000000-0000-4000-8000-000000000001';
insert into user_prefs (user_id) values ('00000000-0000-4000-8000-000000000001') on conflict (user_id) do update set evolution = null;
select bump_goose('00000000-0000-4000-8000-000000000001', 'user', 3);
select pg_temp.ok((select evolution = '{"track":"user","fromLevel":1,"toLevel":2}'::jsonb from user_prefs where user_id = '00000000-0000-4000-8000-000000000001'), 'evolution set on level up');
select clear_evolution('00000000-0000-4000-8000-000000000001');
select bump_goose('00000000-0000-4000-8000-000000000001', 'user', 1);
select pg_temp.ok((select evolution is null and p.requests_done = 4 from user_prefs u join profiles p on p.id = u.user_id where user_id = '00000000-0000-4000-8000-000000000001'), 'no evolution without level up');
select bump_goose('00000000-0000-4000-8000-000000000001', 'ant', -5);
select pg_temp.ok((select ant_jobs_done = 0 from profiles where id = '00000000-0000-4000-8000-000000000001'), 'goose count floors at 0');

/* ---------- เดโม: เลื่อนสถานะแทนอีกฝ่าย (ฉัน = ผู้ฝาก) ---------- */
insert into ids values ('t1', create_task(:S3, 'custom', 'ฝากซื้อน้ำ', '{"label":"สหกรณ์"}', '{"label":"หอสมุด"}', '[]', 20));
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :S2, (select v from ids where k = 't1')), 'จำลองได้เฉพาะงานของคุณ');
select demo_simulate_next(:S3, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :TON from tasks where id = (select v from ids where k = 't1')), 'bot accepted');
select demo_simulate_next(:S3, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'paid' from tasks where id = (select v from ids where k = 't1')), 'paid');
select demo_simulate_next(:S3, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'in_progress' from tasks where id = (select v from ids where k = 't1')), 'bot started');
select demo_simulate_next(:S3, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'delivered' and handoff_photo = 'demo-photo' from tasks where id = (select v from ids where k = 't1')), 'bot delivered');
select release_task(:S3, (select v from ids where k = 't1'));
select pg_temp.ok((select status = 'released' from tasks where id = (select v from ids where k = 't1'))
  and (select kind = 'release' from wallet_entries where task_id = (select v from ids where k = 't1') and user_id = :TON), 'release after simulation');
select demo_simulate_next(:S3, (select v from ids where k = 't1'));  -- จบแล้ว = ไม่ทำอะไร

-- มดจำลองถอนตัว → งานกลับขึ้นบอร์ด แล้วจำลองครั้งถัดไปได้มดคนใหม่
insert into ids values ('t2', create_task(:S3, 'custom', 'ช่วยยกของ', '{"label":"ตึก 1"}', '{"label":"ตึก 1"}', '[]', 30));
select demo_simulate_next(:S3, (select v from ids where k = 't2'));
select demo_runner_withdraw(:S3, (select v from ids where k = 't2'));
select pg_temp.ok((select status = 'open' and ant_id is null from tasks where id = (select v from ids where k = 't2')), 'sim withdraw reopens');
select demo_simulate_next(:S3, (select v from ids where k = 't2'));
select pg_temp.ok((select ant_id is not null and ant_id <> :TON from tasks where id = (select v from ids where k = 't2')), 'next sim ant differs');
select pg_temp.fails(format('select demo_runner_withdraw(%L, %L)', :S3, (select v from ids where k = 't1')), 'ส่งของไปแล้ว');

-- เดโม: ฉัน = มด (ผู้ใช้จริง) → จำลองผู้ฝากจ่าย/ได้รับของไม่ได้ เพราะเงินจะเข้าบัญชีจริง (D-130 · B-03)
insert into ids values ('t3', create_task(:MAY, 'custom', 'ปริ้นงานให้หน่อย', '{"label":"ตึก 2"}', '{"label":"ตึก 2"}', '[]', 25));
select accept_job(:S2, (select v from ids where k = 't3'));
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :S2, (select v from ids where k = 't3')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'awaiting_payment' from tasks where id = (select v from ids where k = 't3')), 'no simulated payment to a real runner');
select pay_task(:MAY, (select v from ids where k = 't3'));
select start_job(:S2, (select v from ids where k = 't3'));
select deliver_job(:S2, (select v from ids where k = 't3'));
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :S2, (select v from ids where k = 't3')), 'บัญชีตัวอย่าง');
select pg_temp.ok((select status = 'delivered' from tasks where id = (select v from ids where k = 't3')), 'no simulated release to a real runner');

-- เดโม: หมดเวลา (เฉพาะเจ้าของ)
insert into ids values ('t4', create_task(:S3, 'custom', 'ต่อคิวแทน', '{"label":"ตึก 3"}', '{"label":"ตึก 3"}', '[]', 15));
select pg_temp.fails(format('select demo_expire(%L, %L, %L)', :S2, 'task', (select v from ids where k = 't4')), 'จำลองได้เฉพาะงานของคุณ');
select demo_expire(:S3, 'task', (select v from ids where k = 't4'));
-- frontend2: งานรอคนรับไม่ปิดเองตามเวลาแล้ว → จำลองหมดเวลาไม่มีผลกับงาน (ยังรอคนรับ)
select pg_temp.ok((select status = 'open' and expires_at is null from tasks where id = (select v from ids where k = 't4')), 'demo expire: tasks stay open');

/* ---------- เดโม: ข้อเสนอจากบอท + ผู้ฝากจำลองยอมรับ ---------- */
insert into ids values ('rq', create_request(:S3, 'borrow', 'ขอยืมเครื่องคิดเลข', 'ใช้สอบบ่ายนี้', '{"label":"หอสมุด"}', 'today', 60));
select demo_tick_request(:S3, (select v from ids where k = 'rq'));
select pg_temp.ok((select count(*) = 0 from offers where request_id = (select v from ids where k = 'rq')), 'no bot offer before 5s');
update service_requests set opened_at = now() - interval '30 seconds' where id = (select v from ids where k = 'rq');
select demo_tick_request(:S3, (select v from ids where k = 'rq'));
select demo_tick_request(:S3, (select v from ids where k = 'rq'));
select pg_temp.ok((select count(*) = 3 and min(price) = 55 and max(price) = 70 from offers
  where request_id = (select v from ids where k = 'rq') and status = 'active'), 'three bot offers, no duplicates, budget-based prices');
select pg_temp.ok((select count(*) >= 3 from notifications where user_id = :S3 and title = 'มีข้อเสนอใหม่'), 'requester notified of offers');
select demo_tick_request(:S2, (select v from ids where k = 'rq'));  -- ไม่ใช่เจ้าของ = ไม่ทำอะไร ไม่ error

insert into ids values ('rq2', create_request(:MAY, 'borrow', 'ขอยืมเสื้อกาวน์', 'ไซซ์ M', '{"label":"ตึกวิทย์"}', 'today', null));
create temp table th (v text);
insert into th values (send_offer(:S2, (select v from ids where k = 'rq2'), 30, 20, 'มีครับ'));
select pg_temp.fails(format('select demo_simulate_requester_accept(%L, %L)', :S1,
  (select id from offers where request_id = (select v from ids where k = 'rq2') and ant_id = :S2)), 'จำลองได้เฉพาะข้อเสนอของคุณ');
insert into ids values ('t5', demo_simulate_requester_accept(:S2, (select id from offers where request_id = (select v from ids where k = 'rq2') and ant_id = :S2)));
select pg_temp.ok((select status = 'awaiting_payment' and ant_id = :S2 and requester_id = :MAY and fee = 30
  from tasks where id = (select v from ids where k = 't5')), 'requester-accept simulated');

/* ---------- เดโม: ออเดอร์เข้าร้าน ---------- */
select pg_temp.fails(format('select demo_simulate_shop_order(%L)', :S2), 'เปิดร้านก่อน');
insert into ids values ('order', demo_simulate_shop_order(:S1));
select pg_temp.ok((select status = 'paid' and kind = 'food' and ant_id = :S1 and requester_id = :MAY and total = 60 and store_id = 'st-s1'
  from tasks where id = (select v from ids where k = 'order')), 'shop order paid into escrow');
select pg_temp.ok((select stock = 3 from menu_items where id = 'm-s1a'), 'stock decremented');
select pg_temp.ok((select kind = 'hold' and amount = 60 from wallet_entries where task_id = (select v from ids where k = 'order') and user_id = :S1), 'seller hold');
select pg_temp.ok(exists (select 1 from notifications where user_id = :S1 and title = 'ออเดอร์ใหม่เข้าร้าน'), 'seller notified');

/* ---------- browser เรียกตรงไม่ได้ ---------- */
select pg_temp.as_user(:S1);
select pg_temp.fails(format('select demo_simulate_next(%L, %L)', :S1, (select v from ids where k = 't2')), 'permission denied');
select pg_temp.fails(format('select bump_goose(%L, %L, 10)', :S1, 'user'), 'permission denied');
select pg_temp.fails(format('select update_storefront(%L, %L)', :S1, 'pink'), 'permission denied');
select pg_temp.as_admin_db();

select 'social + demo: all assertions passed' as result;
