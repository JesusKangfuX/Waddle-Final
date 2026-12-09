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

select 'freelance: all assertions passed' as result;
rollback;
