-- ทดสอบฟรีแลนซ์บนฐานจริง (migration 20261210000900 เป็นต้นไป) · ทั้งไฟล์ rollback
\set ON_ERROR_STOP 1

begin;
select public.demo_reset();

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

\set FAH '''00000000-0000-4000-8000-000000000001'''

/* ---------- 1. ดูบริการฟรีแลนซ์ ---------- */
select pg_temp.ok((select count(*) >= 18 from gigs), 'seed gigs loaded');
select pg_temp.ok((select owner_id is not null and min_price > 0 and jsonb_array_length(portfolio) > 0 from gigs where id = 'g-web-shop'), 'g-web-shop complete');
select pg_temp.ok((select bool_and(r ? 'fromId' and (r->>'fromId') ~ '^[0-9a-f-]{36}$') from gigs, jsonb_array_elements(reviews) r), 'review authors are uuids');
select pg_temp.ok((select (portfolio->0->>'photo') like '/freelance/%' from gigs where id = 'g-web-shop'), 'portfolio photo path');
select pg_temp.ok((select count(*) = 4 from job_posts where status = 'open') and (select count(*) = 2 from proposals where job_id = 'jp-1'), 'seed job posts + proposals');
-- คนที่ยังไม่ล็อกอินเห็นบอร์ดงาน (โพสต์ที่เปิด) แต่ไม่เห็นข้อเสนอ
set local role anon;
select pg_temp.ok((select count(*) = 4 from job_posts), 'anon sees open posts');
reset role;
select pg_temp.fails('set local role anon; select count(*) from proposals', 'permission denied');
reset role;

-- คนที่ยังไม่ล็อกอินดูได้ · เขียนตรงไม่ได้
set local role anon;
select pg_temp.ok((select count(*) >= 18 from gigs), 'anon can read gigs');
select pg_temp.fails($$insert into gigs (owner_id, category, title, min_price) values ('00000000-0000-4000-8000-000000000001', 'web', 'x', 100)$$, 'permission denied');
reset role;
select set_config('request.jwt.claim.sub', :FAH, true);
set local role authenticated;
select pg_temp.ok((select count(*) >= 18 from gigs), 'user can read gigs');
select pg_temp.fails($$update gigs set min_price = 1 where id = 'g-web-shop'$$, 'permission denied');
reset role;

/* ---------- 2. เปิด/แก้/พักบริการของตัวเอง ---------- */
\set TON '''00000000-0000-4000-8000-000000000002'''
\set X9 '''00000000-0000-4000-8000-000000000019'''
create temp table ids (k text primary key, v text);
grant select on ids to authenticated;
insert into ids values ('g1', create_gig(:TON, jsonb_build_object(
  'category', 'design', 'title', 'ออกแบบโปสเตอร์งานชมรม', 'summary', 'โปสเตอร์ A3 พร้อมไฟล์โพสต์โซเชียล', 'description', 'ส่งแบบร่าง 2 แบบ',
  'mode', 'online', 'emoji', '🖼️', 'tone', 'sun', 'minPrice', 299.6, 'days', 3,
  'tags', jsonb_build_array('#โปสเตอร์', 'Canva', 'canva', 'a', 'b', 'c', 'd'),
  'includes', jsonb_build_array('โปสเตอร์ 1 แบบ', '  ', 'ไฟล์ PNG + PDF'),
  'portfolio', jsonb_build_array(jsonb_build_object('id', 'pf-x', 'title', 'โปสเตอร์ค่าย', 'caption', 'A3', 'emoji', '🏕️', 'tone', 'grass', 'price', 450),
                                 jsonb_build_object('id', 'pf-y', 'title', '  ', 'caption', 'ไม่มีชื่อ', 'emoji', '❌', 'tone', 'red')))));
select pg_temp.ok((select owner_id = :TON and min_price = 300 and status = 'active' and area is null and custom_type is null
  and tags = array['โปสเตอร์','Canva','a','b','c'] and includes = array['โปสเตอร์ 1 แบบ','ไฟล์ PNG + PDF']
  and jsonb_array_length(portfolio) = 1 and (portfolio->0->>'price')::int = 450 from gigs where id = (select v from ids where k = 'g1')), 'create_gig normalizes input');
select pg_temp.ok((select count(*) = 1 from gigs where owner_id = :TON and title = 'ออกแบบโปสเตอร์งานชมรม'), 'new gig visible to everyone');
-- กติกาเดียวกับ validGig
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{"category":"web","title":"สั้น","summary":"สรุปยาวพอแล้วนะ","mode":"online","minPrice":100,"days":1,"includes":["x"]}'), 'อย่างน้อย 8 ตัวอักษร');
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{"category":"photo","title":"ถ่ายรูปรับปริญญา","summary":"สรุปยาวพอแล้วนะ","mode":"onsite","minPrice":100,"days":1,"includes":["x"]}'), 'บอกพื้นที่ที่รับนัด');
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{"category":"other","title":"บริการพิเศษของฉัน","summary":"สรุปยาวพอแล้วนะ","mode":"online","minPrice":100,"days":1,"includes":["x"]}'), 'ตั้งชื่อประเภทงาน');
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{"category":"web","title":"ทำเว็บราคาถูกมาก","summary":"สรุปยาวพอแล้วนะ","mode":"online","minPrice":20,"days":1,"includes":["x"]}'), '฿50–100,000');
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{"category":"web","title":"ทำเว็บไซต์ร้านค้า","summary":"สรุปยาวพอแล้วนะ","mode":"online","minPrice":100,"days":1,"includes":[" "]}'), 'อย่างน้อย 1 ข้อ');
-- คนนอก/ยังไม่ยืนยันบัตรนักศึกษา เปิดบริการไม่ได้
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :X9, '{"category":"web","title":"ทำเว็บไซต์ร้านค้า","summary":"สรุปยาวพอแล้วนะ","mode":"online","minPrice":100,"days":1,"includes":["x"]}'), '');
-- แก้ / พัก เฉพาะเจ้าของ
select update_gig(:TON, (select v from ids where k = 'g1'), jsonb_build_object(
  'category', 'photo', 'title', 'ถ่ายรูปโปสเตอร์งานชมรม', 'summary', 'ถ่ายและจัดหน้าให้พร้อมโพสต์', 'mode', 'both', 'area', 'ในมอ',
  'emoji', 'abc', 'tone', 'purple', 'minPrice', 500, 'days', 5, 'includes', jsonb_build_array('ถ่าย 1 ชม.'), 'portfolio', '[]'::jsonb));
select pg_temp.ok((select category = 'photo' and mode = 'both' and area = 'ในมอ' and emoji = '✨' and tone = 'sky' and min_price = 500 and portfolio = '[]'::jsonb
  from gigs where id = (select v from ids where k = 'g1')), 'update_gig');
select pg_temp.fails(format('select update_gig(%L, %L, %L::jsonb)', :FAH, (select v from ids where k = 'g1'), '{}'), 'แก้ได้เฉพาะบริการของคุณ');
select set_gig_status(:TON, (select v from ids where k = 'g1'), 'paused');
select pg_temp.ok((select status = 'paused' from gigs where id = (select v from ids where k = 'g1')), 'paused');
select pg_temp.fails(format('select set_gig_status(%L, %L, %L)', :FAH, (select v from ids where k = 'g1'), 'active'), 'แก้ได้เฉพาะบริการของคุณ');
select pg_temp.fails(format('select set_gig_status(%L, %L, %L)', :TON, (select v from ids where k = 'g1'), 'deleted'), 'สถานะไม่ถูกต้อง');
-- เบราว์เซอร์เรียกตรงไม่ได้
select set_config('request.jwt.claim.sub', :TON, true);
set local role authenticated;
select pg_temp.fails(format('select create_gig(%L, %L::jsonb)', :TON, '{}'), 'permission denied');
select pg_temp.fails(format('select set_gig_status(%L, %L, %L)', :TON, 'g-logo', 'paused'), 'permission denied');
reset role;

/* ---------- 3. ทักถามก่อนจ้าง + ขอใบเสนอราคา ---------- */
-- frontend2 seed: เจ้าของบริการโลโก้เปลี่ยนเป็นคนอื่น → ให้ต้นเป็นเจ้าของในเทสนี้ (rollback ท้ายไฟล์)
update gigs set owner_id = '00000000-0000-4000-8000-000000000002' where id = 'g-logo';
\set MAY '''00000000-0000-4000-8000-000000000003'''
-- ฟ้า (คน มจธ.) ทักบริการโลโก้ของต้น
insert into ids values ('room', open_gig_thread(:FAH, 'g-logo', 'สวัสดีครับ อยากได้โลโก้ร้านกาแฟ'));
select pg_temp.ok((select gig_id = 'g-logo' and task_id is null and title = (select title from gigs where id = 'g-logo') from chat_threads where id = (select v from ids where k = 'room')), 'gig room created');
select pg_temp.ok((select array_agg(user_id order by user_id) = array[:FAH::uuid, :TON::uuid] from thread_members where thread_id = (select v from ids where k = 'room')), 'buyer + seller in room');
select pg_temp.ok((select count(*) = 2 from messages where thread_id = (select v from ids where k = 'room')), 'room note + opener');
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and href = '/chat/' || (select v from ids where k = 'room')), 'seller notified');
select pg_temp.ok(open_gig_thread(:FAH, 'g-logo', 'ทักซ้ำ') = (select v from ids where k = 'room'), 'same room reused');
select pg_temp.ok((select count(*) = 2 from messages where thread_id = (select v from ids where k = 'room')), 'reopen does not resend opener');
select pg_temp.fails(format('select open_gig_thread(%L, %L)', :TON, 'g-logo'), 'นี่คือบริการของคุณเอง');
select pg_temp.fails(format('select open_gig_thread(%L, %L)', :FAH, 'g-nope'), 'ไม่พบบริการนี้');
-- ขอใบเสนอราคา: ห้องเดิม + แถวคำขอ + การ์ดในแชท
select pg_temp.ok(request_quote(:FAH, 'g-logo', jsonb_build_object('detail', 'โลโก้ร้านกาแฟโทนอบอุ่น มีรูปเมล็ดกาแฟ', 'dueDays', 7, 'budget', 1500, 'mode', 'onsite', 'place', 'หอสมุด',
  'answers', jsonb_build_array(jsonb_build_object('q', 'ใช้ที่ไหน', 'a', 'ป้ายหน้าร้าน'), jsonb_build_object('q', 'สี', 'a', ' ')))) = (select v from ids where k = 'room'), 'quote request uses gig room');
select pg_temp.ok((select buyer_id = :FAH and seller_id = :TON and due_days = 7 and budget = 1500 and mode = 'online' and place is null
  and jsonb_array_length(answers) = 1 from quote_requests where gig_id = 'g-logo' and buyer_id = :FAH), 'online gig forces online mode, blank answers dropped');
select pg_temp.ok(exists (select 1 from messages m join quote_requests r on r.id = m.quote_request_id
  where m.thread_id = (select v from ids where k = 'room') and m.sender_id = :FAH and m.text = 'ขอใบเสนอราคา · อยากได้ภายใน 7 วัน · งบ ฿1,500'), 'quote request card in chat');
select pg_temp.ok((select last_message like 'ขอใบเสนอราคา%' from chat_threads where id = (select v from ids where k = 'room')), 'room last message');
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and title = 'มีคำขอใบเสนอราคา'), 'seller notified of quote request');
-- งานนัดเจอ: เก็บสถานที่ไว้
select request_quote(:MAY, 'g-photo', jsonb_build_object('detail', 'ถ่ายรูปรับปริญญาวันซ้อม 2 ชั่วโมง', 'dueDays', 14, 'mode', 'online', 'place', 'หน้าตึกอธิการ'));
select pg_temp.ok((select mode = 'onsite' and place = 'หน้าตึกอธิการ' and budget is null from quote_requests where buyer_id = :MAY and gig_id = 'g-photo'), 'onsite gig keeps place');
select pg_temp.fails(format('select request_quote(%L, %L, %L::jsonb)', :FAH, 'g-logo', '{"detail":"สั้น","dueDays":3}'), 'อย่างน้อย 10 ตัวอักษร');
select pg_temp.fails(format('select request_quote(%L, %L, %L::jsonb)', :FAH, 'g-logo', '{"detail":"รายละเอียดยาวพอแล้ว","dueDays":90}'), '1–60 วัน');
select pg_temp.fails(format('select request_quote(%L, %L, %L::jsonb)', :FAH, 'g-logo', '{"detail":"รายละเอียดยาวพอแล้ว","dueDays":3,"budget":0}'), '฿1–100,000');
select pg_temp.fails(format('select request_quote(%L, %L, %L::jsonb)', :X9, 'g-logo', '{"detail":"รายละเอียดยาวพอแล้ว","dueDays":3}'), '');
-- เห็นเฉพาะคู่สนทนา
select set_config('request.jwt.claim.sub', :MAY, true);
set local role authenticated;
select pg_temp.ok((select count(*) >= 1 from quote_requests) and not exists (select 1 from quote_requests where buyer_id <> :MAY and seller_id <> :MAY), 'may sees only her requests');
select pg_temp.ok((select count(*) = 0 from thread_view where id = (select v from ids where k = 'room')), 'may cannot see fah room');
reset role;
select set_config('request.jwt.claim.sub', :TON, true);
set local role authenticated;
select pg_temp.ok((select count(*) = 1 from quote_requests where gig_id = 'g-logo' and buyer_id = :FAH), 'seller sees request');
select pg_temp.ok((select gig_id = 'g-logo' from thread_view where id = (select v from ids where k = 'room')), 'thread_view.gig_id');
select pg_temp.fails(format('select request_quote(%L, %L, %L::jsonb)', :TON, 'g-photo', '{}'), 'permission denied');
reset role;

/* ---------- 4. ส่งใบเสนอราคา + ตอบรับ/ปฏิเสธ ---------- */
-- ต้นส่งใบเสนอราคาในห้องของฟ้า
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', :FAH, (select v from ids where k = 'room'), '{"price":900,"days":5}'), 'เฉพาะเจ้าของบริการ');
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'room'), '{"price":500,"days":5}'), 'ไม่ต่ำกว่าราคาเริ่มต้น');
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'room'), '{"price":900,"days":90}'), '1–60 วัน');
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'room'),
  '{"price":900,"days":5,"milestones":[{"title":"ร่าง","percent":30},{"title":"เสร็จ","percent":60}]}'), '100%');
insert into ids values ('q1', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้ร้านกาแฟ","scope":"ร่าง 3 แบบ","price":900,"days":5,"revisions":2}'::jsonb));
select pg_temp.ok((select status = 'active' and buyer_id = :FAH and seller_id = :TON and price = 900 from quotes where id = (select v from ids where k = 'q1')), 'quote sent');
select pg_temp.ok(exists (select 1 from messages where quote_id = (select v from ids where k = 'q1') and text = 'ใบเสนอราคา ฿900 · ส่งใน 5 วัน'), 'quote card in chat');
select pg_temp.ok(exists (select 1 from notifications where user_id = :FAH and title = 'ได้รับใบเสนอราคา'), 'buyer notified');
-- ปฏิเสธ → ส่งใบใหม่ (ใบเก่าถูกแทน)
select pg_temp.fails(format('select decline_quote(%L, %L, %L)', :TON, (select v from ids where k = 'q1'), 'x'), 'เฉพาะใบเสนอราคาที่ส่งถึงคุณ');
select decline_quote(:FAH, (select v from ids where k = 'q1'), 'แพงไป');
select pg_temp.ok((select status = 'declined' and decline_reason = 'แพงไป' from quotes where id = (select v from ids where k = 'q1')), 'declined with reason');
select pg_temp.fails(format('select accept_quote(%L, %L)', :FAH, (select v from ids where k = 'q1')), 'ใช้ไม่ได้แล้ว');
insert into ids values ('q2', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้ร้านกาแฟ","scope":"ร่าง 2 แบบ","price":801,"days":4,"revisions":1,
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
insert into ids values ('q3', send_quote(:TON, (select v from ids where k = 'room'), '{"title":"โลโก้ร้านกาแฟ","scope":"ร่าง 2 แบบ","price":800,"days":4,"revisions":1,
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
select pg_temp.ok((select status = 'superseded' from quotes where id = (select v from ids where k = 'q2')), 'new quote supersedes old');
-- ยอมรับ → งานฟรีแลนซ์รอชำระในห้องเดิม
insert into ids values ('ft', accept_quote(:FAH, (select v from ids where k = 'q3')));
select pg_temp.ok((select kind = 'freelance' and status = 'awaiting_payment' and requester_id = :FAH and ant_id = :TON and total = 800 and fee = 0
  and thread_id = (select v from ids where k = 'room') and freelance->>'gigId' = 'g-logo' and freelance->>'mode' = 'online'
  and (freelance->>'revisionsLeft')::int = 1 and freelance->>'brief' like 'สิ่งที่ขอ:%ใช้ที่ไหน: ป้ายหน้าร้าน%ขอบเขตตามใบเสนอราคา: ร่าง 2 แบบ'
  and freelance->'milestones' = '[{"title":"แบบร่าง","amount":240,"status":"todo"},{"title":"งานเสร็จ","amount":560,"status":"todo"}]'::jsonb
  from tasks where id = (select v from ids where k = 'ft')), 'freelance task created');
select pg_temp.ok((select status = 'accepted' and task_id = (select v from ids where k = 'ft') from quotes where id = (select v from ids where k = 'q3')), 'quote accepted');
select pg_temp.ok((select task_id = (select v from ids where k = 'ft') from chat_threads where id = (select v from ids where k = 'room')), 'room becomes task room');
select pg_temp.ok((select count(*) = 1 from task_items where task_id = (select v from ids where k = 'ft') and price = 800), 'item at quote price');
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and title = 'ลูกค้ายอมรับใบเสนอราคา'), 'seller notified of accept');
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'room'), '{"price":900,"days":5}'), 'เฉพาะห้องสอบถามบริการ');
-- ทักบริการเดิมอีกครั้งหลังจ้างแล้ว = ห้องใหม่
select pg_temp.ok(open_gig_thread(:FAH, 'g-logo') <> (select v from ids where k = 'room'), 'new inquiry room after hire');
-- จ่ายเงินด้วย pay_task เดิม
select pay_task(:FAH, (select v from ids where k = 'ft'));
select pg_temp.ok((select status = 'paid' from tasks where id = (select v from ids where k = 'ft')), 'freelance paid');
select pg_temp.ok(exists (select 1 from wallet_entries where task_id = (select v from ids where k = 'ft') and user_id = :TON and kind = 'hold' and amount = 800), 'escrow hold');
-- งานนัดเจอ: ต้องมีวันเวลาและสถานที่ · งานไปอยู่ในโหมด onsite
insert into ids values ('proom', (select thread_id from quote_requests where buyer_id = :MAY and gig_id = 'g-photo'));
select pg_temp.fails(format('select send_quote(%L, %L, %L::jsonb)', '00000000-0000-4000-8000-000000000021', (select v from ids where k = 'proom'), '{"price":1200,"days":7}'), 'งานนัดเจอ');
insert into ids values ('pq', send_quote('00000000-0000-4000-8000-000000000021', (select v from ids where k = 'proom'),
  jsonb_build_object('title', 'ถ่ายรับปริญญา', 'scope', '2 ชม.', 'price', 1200, 'days', 7, 'meetAt', (now() + interval '3 days')::text, 'meetPlace', 'หน้าตึกอธิการ')));
insert into ids values ('pt', accept_quote(:MAY, (select v from ids where k = 'pq')));
select pg_temp.ok((select freelance->>'mode' = 'onsite' and freelance->>'place' = 'หน้าตึกอธิการ' and freelance->>'when' like '%น.' and pickup_label = 'นัดเจอ · หน้าตึกอธิการ'
  and freelance->'milestones' is null from tasks where id = (select v from ids where k = 'pt')), 'onsite freelance task');
-- เห็นเฉพาะคู่สัญญา
select set_config('request.jwt.claim.sub', :MAY, true);
set local role authenticated;
select pg_temp.ok((select count(*) >= 1 from quotes) and not exists (select 1 from quotes where buyer_id <> :MAY and seller_id <> :MAY), 'may sees only her quotes');
select pg_temp.ok((select freelance->>'gigId' = 'g-photo' from task_view where id = (select v from ids where k = 'pt')), 'task_view.freelance');
select pg_temp.fails(format('select accept_quote(%L, %L)', :MAY, (select v from ids where k = 'pq')), 'permission denied');
reset role;

/* ---------- 5. ส่งงาน · ขอแก้ · อนุมัติทีละงวด ---------- */
-- งาน ft: 2 งวด ฿240 + ฿560 · จ่ายแล้ว
select pg_temp.fails(format('select release_task(%L, %L)', :FAH, (select v from ids where k = 'ft')), 'อนุมัติได้หลังฟรีแลนซ์ส่งงานแล้ว');
select pg_temp.fails(format('select deliver_work(%L, %L, %L)', :FAH, (select v from ids where k = 'ft'), 'x'), 'เฉพาะงานฟรีแลนซ์ที่คุณรับไว้');
select pg_temp.fails(format('select deliver_work(%L, %L, %L)', :TON, (select v from ids where k = 'ft'), '  '), 'เขียนสรุป');
select deliver_work(:TON, (select v from ids where k = 'ft'), 'ร่างโลโก้ 2 แบบ', 'https://drive.example.com/logo');
select pg_temp.ok((select status = 'delivered' and freelance->'milestones'->0->>'status' = 'delivered'
  and freelance->'deliveries'->0->>'note' = 'งวดที่ 1 “แบบร่าง”: ร่างโลโก้ 2 แบบ' and freelance->'deliveries'->0->>'link' = 'https://drive.example.com/logo'
  from tasks where id = (select v from ids where k = 'ft')), 'delivered milestone 1');
select pg_temp.ok((select array_agg(status order by at, id) @> array['paid','in_progress','delivered'] from task_events where task_id = (select v from ids where k = 'ft')), 'timeline paid → in_progress → delivered');
-- ขอแก้ → กลับไปกำลังทำ งวดกลับเป็น todo
select pg_temp.fails(format('select request_revision(%L, %L, %L)', :FAH, (select v from ids where k = 'ft'), 'สั้น'), 'อย่างน้อย 5 ตัวอักษร');
select pg_temp.fails(format('select request_revision(%L, %L, %L)', :TON, (select v from ids where k = 'ft'), 'แก้สีหน่อยครับ'), 'เฉพาะงานที่คุณจ้าง');
select request_revision(:FAH, (select v from ids where k = 'ft'), 'ขอสีน้ำตาลเข้มขึ้นหน่อย');
select pg_temp.ok((select status = 'in_progress' and freelance->'milestones'->0->>'status' = 'todo' and jsonb_array_length(freelance->'revisionNotes') = 1
  from tasks where id = (select v from ids where k = 'ft')), 'revision back to in progress');
select pg_temp.ok(exists (select 1 from messages where thread_id = (select v from ids where k = 'room') and text = 'ผู้จ้างขอแก้ (ครั้งที่ 1): ขอสีน้ำตาลเข้มขึ้นหน่อย'), 'revision message');
-- ส่งใหม่ → อนุมัติงวด 1: โอน ฿240 · hold เหลือ ฿560 · กลับไปทำงวด 2
select deliver_work(:TON, (select v from ids where k = 'ft'), 'แก้สีแล้ว');
select release_task(:FAH, (select v from ids where k = 'ft'));
select pg_temp.ok((select status = 'in_progress' and freelance->'milestones'->0->>'status' = 'released' and freelance->'milestones'->1->>'status' = 'todo'
  from tasks where id = (select v from ids where k = 'ft')), 'milestone 1 released, back to work');
select pg_temp.ok((select amount = 560 and kind = 'hold' from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone is null), 'hold reduced');
select pg_temp.ok((select amount = 240 and kind = 'release' from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone = 0), 'milestone 1 paid out');
select pg_temp.ok(exists (select 1 from notifications where user_id = :TON and title = 'ลูกค้าอนุมัติงวดแล้ว'), 'seller notified of milestone');
-- งวดสุดท้าย → ปิดงาน โอนที่เหลือ ฿560 · บริการได้ยอดงานเพิ่ม
insert into ids values ('orders', (select orders_done::text from gigs where id = 'g-logo'));
select deliver_work(:TON, (select v from ids where k = 'ft'), 'ไฟล์ครบทุกขนาด');
select pg_temp.ok((select freelance->'deliveries'->2->>'note' like 'งวดที่ 2 “งานเสร็จ”:%' from tasks where id = (select v from ids where k = 'ft')), 'milestone 2 delivery');
select release_task(:FAH, (select v from ids where k = 'ft'));
select pg_temp.ok((select status = 'released' and freelance->'milestones'->1->>'status' = 'released' from tasks where id = (select v from ids where k = 'ft')), 'task released');
select pg_temp.ok((select amount = 560 and kind = 'release' from wallet_entries where task_id = (select v from ids where k = 'ft') and milestone is null), 'final release = remaining');
select pg_temp.ok((select sum(amount) = 800 from wallet_entries where task_id = (select v from ids where k = 'ft') and kind = 'release'), 'total paid = price');
select pg_temp.ok((select orders_done = (select v::int + 1 from ids where k = 'orders') and recent_prices[cardinality(recent_prices)] = 800 from gigs where id = 'g-logo'), 'gig stats updated');
-- งานไม่แบ่งงวด: ส่ง → อนุมัติครั้งเดียวจบ
select pay_task(:MAY, (select v from ids where k = 'pt'));
select deliver_work('00000000-0000-4000-8000-000000000021', (select v from ids where k = 'pt'), 'ไฟล์รูป 50 รูป');
select release_task(:MAY, (select v from ids where k = 'pt'));
select pg_temp.ok((select status = 'released' from tasks where id = (select v from ids where k = 'pt')), 'single payment released');
select pg_temp.ok((select amount = 1200 and kind = 'release' from wallet_entries where task_id = (select v from ids where k = 'pt')), 'single payout = price');
-- งานในมอยังโอนเหมือนเดิม
insert into ids values ('camp', create_task(:FAH, 'custom', 'ฝากซื้อน้ำ', '{"label":"ร้านน้ำ"}', '{"label":"ตึก 1"}', '[]', 20));
select accept_job(:TON, (select v from ids where k = 'camp'));
select pay_task(:FAH, (select v from ids where k = 'camp'));
select start_job(:TON, (select v from ids where k = 'camp'));
select release_task(:FAH, (select v from ids where k = 'camp'));
select pg_temp.ok((select status = 'released' from tasks where id = (select v from ids where k = 'camp')), 'campus task release unchanged');
select pg_temp.ok((select amount = 20 and kind = 'release' from wallet_entries where task_id = (select v from ids where k = 'camp')), 'campus payout unchanged');
select set_config('request.jwt.claim.sub', :TON, true);
set local role authenticated;
select pg_temp.fails(format('select deliver_work(%L, %L, %L)', :TON, (select v from ids where k = 'ft'), 'x'), 'permission denied');
reset role;

/* ---------- 6. รีวิวฟรีแลนซ์ → ขึ้นในหน้าบริการ ---------- */
insert into ids values ('rcount', (select jsonb_array_length(reviews)::text from gigs where id = 'g-logo'));
select submit_review(:FAH, (select v from ids where k = 'ft'), 3, 'สวยดี แต่ช้าไปนิด');
select pg_temp.ok((select jsonb_array_length(reviews) = (select v::int + 1 from ids where k = 'rcount') and reviews->0->>'comment' = 'สวยดี แต่ช้าไปนิด'
  and reviews->0->>'fromId' = :FAH and (reviews->0->>'rating')::int = 3 from gigs where id = 'g-logo'), 'review shown on gig');
select pg_temp.ok((select rating = (select round(avg((r->>'rating')::numeric), 1) from jsonb_array_elements(reviews) r) from gigs where id = 'g-logo'), 'gig rating recomputed');
-- ฟรีแลนซ์รีวิวกลับ ไม่ขึ้นในหน้าบริการ
select submit_review(:TON, (select v from ids where k = 'ft'), 5, 'ลูกค้าน่ารัก');
select pg_temp.ok((select reviews->0->>'comment' = 'สวยดี แต่ช้าไปนิด' from gigs where id = 'g-logo'), 'seller review not on gig');
-- รีวิวงานในมอ ไม่กระทบบริการ
select submit_review(:FAH, (select v from ids where k = 'camp'), 5, 'ไวมาก');
select pg_temp.ok((select reviews->0->>'comment' = 'สวยดี แต่ช้าไปนิด' from gigs where id = 'g-logo'), 'campus review not on gig');

/* ---------- 7. โพสต์หาฟรีแลนซ์ · บอร์ดงาน · ข้อเสนอ · เลือกฟรีแลนซ์ ---------- */
select pg_temp.fails(format('select create_job_post(%L, %L::jsonb)', :MAY, '{"category":"design","title":"โลโก้","detail":"รายละเอียดยาวพอ","mode":"online","dueDays":5}'), 'อย่างน้อย 6 ตัวอักษร');
select pg_temp.fails(format('select create_job_post(%L, %L::jsonb)', :MAY, '{"category":"design","title":"ออกแบบโลโก้ชมรม","detail":"สั้น","mode":"online","dueDays":5}'), 'อย่างน้อย 2 ข้อ');
select pg_temp.fails(format('select create_job_post(%L, %L::jsonb)', :MAY, '{"category":"photo","title":"ถ่ายรูปงานชมรม","detail":"ถ่ายรูปงานกีฬาสี","mode":"onsite","dueDays":5}'), 'บอกสถานที่');
select pg_temp.fails(format('select create_job_post(%L, %L::jsonb)', :MAY, '{"category":"design","title":"ออกแบบโลโก้ชมรม","detail":"รายละเอียดยาวพอ","mode":"online","dueDays":5,"fixedPrice":50}'), '฿100–100,000');
insert into ids values ('jp', create_job_post(:MAY, '{"category":"design","title":"ออกแบบโลโก้ชมรมดนตรี","detail":"อยากได้โลโก้มินิมอล","mode":"online","dueDays":7,"budgetRange":"1k3k",
  "answers":[{"q":"ใช้ที่ไหน","a":"เสื้อชมรม"},{"q":"สี","a":""}]}'::jsonb));
select pg_temp.ok((select status = 'open' and budget_range = '1k3k' and fixed_price is null and jsonb_array_length(answers) = 1 and expires_at > now() + interval '6 days'
  from job_posts where id = (select v from ids where k = 'jp')), 'job post created');
-- ราคาเดียว → budget = unsure
insert into ids values ('jp2', create_job_post(:MAY, '{"category":"design","title":"ทำสติกเกอร์ไลน์ชมรม","detail":"8 ลาย ธีมดนตรี","mode":"online","dueDays":10,"budgetRange":"3k10k","fixedPrice":1500}'::jsonb));
select pg_temp.ok((select budget_range = 'unsure' and fixed_price = 1500 from job_posts where id = (select v from ids where k = 'jp2')), 'fixed price post');
-- ฟรีแลนซ์ส่งข้อเสนอ
select pg_temp.fails(format('select send_proposal(%L, %L, %L::jsonb)', :MAY, (select v from ids where k = 'jp'), '{"price":900,"days":5,"message":"สนใจครับ ทำได้เลย","scope":["x"]}'), 'โพสต์ของตัวเอง');
select pg_temp.fails(format('select send_proposal(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'jp'), '{"price":900,"days":5,"message":"สั้น","scope":["x"]}'), 'อย่างน้อย 10 ตัวอักษร');
select pg_temp.fails(format('select send_proposal(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'jp'), '{"price":900,"days":5,"message":"สนใจครับ ทำได้เลย","scope":[" "]}'), 'อย่างน้อย 1 ข้อ');
select pg_temp.fails(format('select send_proposal(%L, %L, %L::jsonb)', :TON, (select v from ids where k = 'jp'), '{"quick":true,"days":5,"message":"สนใจครับ ทำได้เลย","scope":["x"]}'), 'เสนอราคาเอง');
insert into ids values ('pp1', send_proposal(:TON, (select v from ids where k = 'jp'), '{"price":1200,"days":5,"revisions":2,"message":"สนใจครับ ดูผลงานในโปรไฟล์ได้","scope":["โลโก้ 3 แบบ","ไฟล์ AI"],"gigId":"g-logo",
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
insert into ids values ('pp1b', send_proposal(:TON, (select v from ids where k = 'jp'), '{"price":1000,"days":5,"revisions":2,"message":"ปรับราคาให้ครับ ส่งไวกว่าเดิม","scope":["โลโก้ 3 แบบ"],"gigId":"g-logo",
  "milestones":[{"title":"แบบร่าง","percent":30},{"title":"งานเสร็จ","percent":70}]}'::jsonb));
select pg_temp.ok((select status = 'closed' from proposals where id = (select v from ids where k = 'pp1')), 'new proposal replaces old');
select pg_temp.ok(exists (select 1 from notifications where user_id = :MAY and title = 'มีข้อเสนอใหม่'), 'poster notified');
insert into ids values ('pp2', send_proposal('00000000-0000-4000-8000-000000000007', (select v from ids where k = 'jp'), '{"price":800,"days":6,"message":"วาดลายเส้นมือให้ได้ค่ะ","scope":["โลโก้ 2 แบบ"]}'::jsonb));
insert into ids values ('ppq', send_proposal(:TON, (select v from ids where k = 'jp2'), '{"quick":true,"price":1,"days":10,"message":"ขอรับงานนี้ตามราคาที่ตั้ง","scope":["ทำงานตามรายละเอียดในโพสต์"]}'::jsonb));
select pg_temp.ok((select price = 1500 and quick from proposals where id = (select v from ids where k = 'ppq')), 'quick proposal uses post price');
-- ถอนข้อเสนอ
select withdraw_proposal(:TON, (select v from ids where k = 'ppq'));
select pg_temp.fails(format('select withdraw_proposal(%L, %L)', :TON, (select v from ids where k = 'ppq')), 'ปิดไปแล้ว');
-- RLS: บอร์ดงานเห็นโพสต์ที่เปิด · ข้อเสนอเห็นเฉพาะเจ้าของโพสต์/ผู้เสนอ
select set_config('request.jwt.claim.sub', :FAH, true);
set local role authenticated;
select pg_temp.ok((select count(*) = 2 from job_posts where requester_id = :MAY), 'board shows open posts');
select pg_temp.ok((select count(*) = 0 from proposals where job_id = (select v from ids where k = 'jp')), 'others cannot see proposals');
reset role;
select set_config('request.jwt.claim.sub', :MAY, true);
set local role authenticated;
select pg_temp.ok((select count(*) = 4 from proposals where job_id in ((select v from ids where k = 'jp'), (select v from ids where k = 'jp2'))), 'poster sees all proposals');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000007', true);
set local role authenticated;
select pg_temp.ok((select count(*) = 1 from proposals), 'freelancer sees own proposal only');
reset role;
-- แก้โพสต์ → ข้อเสนอเดิมปิด
select update_job_post(:MAY, (select v from ids where k = 'jp2'), '{"category":"design","title":"ทำสติกเกอร์ไลน์ชมรมดนตรี","detail":"16 ลาย ธีมดนตรี","mode":"online","dueDays":12,"fixedPrice":2500}'::jsonb);
select pg_temp.ok((select fixed_price = 2500 and edited_at is not null from job_posts where id = (select v from ids where k = 'jp2')), 'post edited');
-- เลือกข้อเสนอ → งานฟรีแลนซ์ + ห้องแชทของงาน · ข้อเสนออื่นปิด · โพสต์จ้างแล้ว
select pg_temp.fails(format('select accept_proposal(%L, %L)', :TON, (select v from ids where k = 'pp1b')), 'เฉพาะข้อเสนอในโพสต์ของคุณ');
insert into ids values ('jt', accept_proposal(:MAY, (select v from ids where k = 'pp1b')));
select pg_temp.ok((select kind = 'freelance' and status = 'awaiting_payment' and requester_id = :MAY and ant_id = :TON and total = 1000
  and freelance->>'gigId' = 'g-logo' and freelance->>'brief' like 'ใช้ที่ไหน: เสื้อชมรม%อยากได้โลโก้มินิมอล'
  and freelance->'milestones' = '[{"title":"แบบร่าง","amount":300,"status":"todo"},{"title":"งานเสร็จ","amount":700,"status":"todo"}]'::jsonb
  from tasks where id = (select v from ids where k = 'jt')), 'hire from proposal');
select pg_temp.ok((select th.task_id = t.id and (select count(*) from thread_members m where m.thread_id = th.id) = 2
  from tasks t join chat_threads th on th.id = t.thread_id where t.id = (select v from ids where k = 'jt')), 'task room created');
select pg_temp.ok((select status = 'hired' and task_id = (select v from ids where k = 'jt') from job_posts where id = (select v from ids where k = 'jp')), 'post hired');
select pg_temp.ok((select status = 'closed' from proposals where id = (select v from ids where k = 'pp2')), 'other proposals closed');
select pg_temp.fails(format('select delete_job_post(%L, %L)', :MAY, (select v from ids where k = 'jp')), 'จ้างแล้ว ลบไม่ได้');
select pg_temp.fails(format('select update_job_post(%L, %L, %L::jsonb)', :MAY, (select v from ids where k = 'jp'), '{}'), 'แก้ไขไม่ได้');
-- ปิด / ลบ โพสต์ที่ยังไม่จ้าง
select close_job_post(:MAY, (select v from ids where k = 'jp2'));
select pg_temp.ok((select status = 'closed' from job_posts where id = (select v from ids where k = 'jp2')), 'post closed');
select pg_temp.fails(format('select close_job_post(%L, %L)', :FAH, (select v from ids where k = 'jp2')), 'ปิดได้เฉพาะโพสต์ของคุณ');
select delete_job_post(:MAY, (select v from ids where k = 'jp2'));
select pg_temp.ok(not exists (select 1 from job_posts where id = (select v from ids where k = 'jp2')), 'post deleted');
select set_config('request.jwt.claim.sub', :MAY, true);
set local role authenticated;
select pg_temp.fails(format('select create_job_post(%L, %L::jsonb)', :MAY, '{}'), 'permission denied');
reset role;

/* ---------- 8. ปุ่ม DEMO ฝั่งฟรีแลนซ์ (migration 20261210001600) ---------- */
-- ลูกค้าตัวอย่าง (คุณเจน) ทักบริการสไลด์ของฟ้า + ขอใบเสนอราคา
insert into ids values ('dth', demo_customer_inquiry(:FAH, 'g-slide'));
select pg_temp.ok((select buyer_id = '00000000-0000-4000-8000-000000000022' and seller_id = :FAH and budget = 500 and due_days = 6 and mode = 'online'
  from quote_requests where thread_id = (select v from ids where k = 'dth')), 'demo inquiry request');
select pg_temp.ok(demo_customer_inquiry(:FAH, 'g-slide') = (select v from ids where k = 'dth'), 'demo inquiry reuses room');
select pg_temp.fails(format('select demo_customer_inquiry(%L, %L)', :FAH, 'g-logo'), 'บริการของคุณ');
-- ลูกค้าตัวอย่างยอมรับใบเสนอราคาของฟ้า → งานจ่ายแล้ว
insert into ids values ('dq', send_quote(:FAH, (select v from ids where k = 'dth'), '{"price":600,"days":5}'::jsonb));
insert into ids values ('dt', demo_buyer_accept_quote(:FAH, (select v from ids where k = 'dq')));
select pg_temp.ok((select kind = 'freelance' and status = 'paid' and requester_id = '00000000-0000-4000-8000-000000000022' and ant_id = :FAH and total = 600
  from tasks where id = (select v from ids where k = 'dt')), 'demo buyer accepted + paid');
select pg_temp.fails(format('select demo_buyer_accept_quote(%L, %L)', :FAH, (select v from ids where k = 'dq')), 'ใช้ไม่ได้แล้ว');
-- ฟรีแลนซ์ตัวอย่างส่งใบเสนอราคาให้เมย์ (งานนัดเจอ) · ปฏิเสธว่าแพง → ใบใหม่ถูกลง
insert into ids values ('dth2', request_quote(:MAY, 'g-photo', '{"detail":"ถ่ายรูปรับปริญญา 2 ชั่วโมง","dueDays":5,"budget":1000,"mode":"onsite","place":"หน้าตึก"}'::jsonb));
insert into ids values ('dq2', demo_seller_quote(:MAY, (select v from ids where k = 'dth2')));
select pg_temp.ok((select price = 1100 and days = 5 and meet_place = 'หน้าตึก' and meet_at > now() and buyer_id = :MAY and status = 'active'
  from quotes where id = (select v from ids where k = 'dq2')), 'demo seller quote');
select decline_quote(:MAY, (select v from ids where k = 'dq2'), 'แพงไป ขอลดหน่อย');
insert into ids values ('dq3', demo_seller_quote(:MAY, (select v from ids where k = 'dth2')));
select pg_temp.ok((select price = 950 and status = 'active' from quotes where id = (select v from ids where k = 'dq3')), 'demo seller lowers after decline');
select pg_temp.fails(format('select demo_seller_quote(%L, %L)', :FAH, (select v from ids where k = 'dth')), 'ไม่ใช่ห้องสอบถามบริการ');
-- ผู้จ้างตัวอย่าง (เมย์) เลือกข้อเสนอของฟ้า → งานจ่ายแล้ว
insert into ids values ('djp', create_job_post(:MAY, '{"category":"writing","title":"แปลบทคัดย่อเป็นอังกฤษ","detail":"บทคัดย่อ 1 หน้า ส่งภายในสัปดาห์","mode":"online","dueDays":5}'::jsonb));
insert into ids values ('dpp', send_proposal(:FAH, (select v from ids where k = 'djp'), '{"price":400,"days":3,"message":"แปลงานวิชาการบ่อย ส่งไวครับ","scope":["แปล 1 หน้า"]}'::jsonb));
insert into ids values ('dt2', demo_client_accept_proposal(:FAH, (select v from ids where k = 'dpp')));
select pg_temp.ok((select status = 'paid' and requester_id = :MAY and ant_id = :FAH and total = 400 from tasks where id = (select v from ids where k = 'dt2')), 'demo client accepted + paid');
select pg_temp.fails(format('select demo_client_accept_proposal(%L, %L)', :TON, (select v from ids where k = 'dpp')), 'ใช้ไม่ได้แล้ว');
-- ปุ่มจำลองขั้นต่อไปกับงานฟรีแลนซ์: เริ่ม → ส่งงานผ่าน deliver_work → ฟรีแลนซ์จำลองผู้จ้างอนุมัติ
select demo_simulate_next(:MAY, (select v from ids where k = 'dt2'));
select pg_temp.ok((select status = 'in_progress' from tasks where id = (select v from ids where k = 'dt2')), 'sim: started');
select demo_simulate_next(:FAH, (select v from ids where k = 'dt2'));
select pg_temp.ok((select status = 'in_progress' from tasks where id = (select v from ids where k = 'dt2')), 'sim: freelancer side waits while in progress');
select demo_simulate_next(:MAY, (select v from ids where k = 'dt2'));
select pg_temp.ok((select status = 'delivered' and jsonb_array_length(freelance->'deliveries') = 1 from tasks where id = (select v from ids where k = 'dt2')), 'sim: delivered via deliver_work');
select demo_simulate_next(:FAH, (select v from ids where k = 'dt2'));
select pg_temp.ok((select status = 'released' from tasks where id = (select v from ids where k = 'dt2')), 'sim: approved');

select 'freelance: all assertions passed' as result;
rollback;
