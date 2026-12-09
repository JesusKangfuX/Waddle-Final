-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 2: เปิด/แก้/พักบริการของตัวเอง (ชีต Freelance แถว 6)
-- กติกาเดียวกับ validGig() ใน lib/data/mock/index.ts · ข้อความผ่านการคัดกรองที่ server ก่อน (rpc-registry: create_gig/update_gig)

-- ตรวจและจัดรูปข้อมูลบริการจากฟอร์ม → jsonb ที่พร้อมบันทึก (raise ข้อความไทยเมื่อไม่ผ่าน)
create or replace function public._gig_input(p jsonb)
returns jsonb language plpgsql set search_path = public as $$
declare
  v_title text := btrim(coalesce(p->>'title', ''));
  v_summary text := btrim(coalesce(p->>'summary', ''));
  v_desc text := btrim(coalesce(p->>'description', ''));
  v_cat text := p->>'category';
  v_mode text := coalesce(p->>'mode', 'online');
  v_area text := nullif(btrim(coalesce(p->>'area', '')), '');
  v_custom text := regexp_replace(btrim(coalesce(p->>'customType', '')), '\s+', ' ', 'g');
  v_price numeric := (p->>'minPrice')::numeric;
  v_days numeric := (p->>'days')::numeric;
  v_emoji text := coalesce(p->>'emoji', '');
  v_tone text := coalesce(p->>'tone', 'sky');
  v_tags text[] := '{}';
  v_includes text[] := '{}';
  v_portfolio jsonb := '[]'::jsonb;
  v_tag text;
  v_seen text[] := '{}';
  v_item jsonb;
  v_pprice numeric;
begin
  if v_cat is null or v_cat not in ('web','design','photo','writing','tutor','cad','it','event','other') then raise exception 'เลือกหมวดบริการ'; end if;
  if char_length(v_title) < 8 then raise exception 'ตั้งชื่อบริการให้ชัด อย่างน้อย 8 ตัวอักษร เช่น “ทำเว็บไซต์ร้านค้า”'; end if;
  if char_length(v_title) > 80 then raise exception 'ชื่อบริการยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(v_summary) < 8 then raise exception 'เขียนสรุปสั้น ๆ ว่าลูกค้าจะได้อะไร'; end if;
  if char_length(v_summary) > 160 then raise exception 'สรุปสั้นยาวเกิน 160 ตัวอักษร'; end if;
  if char_length(v_desc) > 4000 then raise exception 'รายละเอียดยาวเกิน 4,000 ตัวอักษร'; end if;
  if v_mode not in ('online','onsite','both') then raise exception 'เลือกรูปแบบการทำงาน'; end if;
  if v_mode in ('onsite','both') and v_area is null then raise exception 'บริการนัดเจอ: บอกพื้นที่ที่รับนัด เช่น ในมอ บางมด'; end if;
  if char_length(coalesce(v_area, '')) > 120 then raise exception 'พื้นที่รับนัดยาวเกิน 120 ตัวอักษร'; end if;
  if v_cat = 'other' and char_length(v_custom) not between 2 and 30 then
    raise exception 'หมวดอื่น ๆ: ตั้งชื่อประเภทงาน 2–30 ตัวอักษร เช่น “แต่งหน้า/ทำผม”';
  end if;
  if v_price is null or round(v_price) not between 50 and 100000 then raise exception 'ราคาเริ่มต้นต้องอยู่ระหว่าง ฿50–100,000'; end if;
  if v_days is null or v_days not between 1 and 60 then raise exception 'ระยะเวลาโดยทั่วไป 1–60 วัน'; end if;

  -- คำค้น: ไม่ซ้ำ ไม่เกิน 5 คำ คำละไม่เกิน 24 ตัวอักษร (เหมือน parseTags)
  if jsonb_typeof(p->'tags') = 'array' then
    for v_tag in select btrim(regexp_replace(regexp_replace(x, '^#+', ''), '\s+', ' ', 'g')) from jsonb_array_elements_text(p->'tags') x loop
      v_tag := btrim(left(v_tag, 24));
      continue when v_tag = '' or lower(v_tag) = any(v_seen);
      v_seen := v_seen || lower(v_tag);
      v_tags := v_tags || v_tag;
      exit when cardinality(v_tags) = 5;
    end loop;
  end if;

  if jsonb_typeof(p->'includes') = 'array' then
    select coalesce(array_agg(btrim(x)) filter (where btrim(x) <> ''), '{}') into v_includes from jsonb_array_elements_text(p->'includes') x;
  end if;
  if cardinality(v_includes) = 0 then raise exception 'บอกว่าบริการนี้ทำอะไรได้บ้าง อย่างน้อย 1 ข้อ'; end if;
  if cardinality(v_includes) > 20 then raise exception 'สิ่งที่ทำได้ใส่ได้ไม่เกิน 20 ข้อ'; end if;

  -- ผลงาน: สูงสุด 6 ชิ้น · ชิ้นที่ไม่มีชื่อข้ามไป · ราคา (ไม่บังคับ) ฿1–100,000
  if jsonb_typeof(p->'portfolio') = 'array' then
    for v_item in select x from jsonb_array_elements(p->'portfolio') x loop
      continue when btrim(coalesce(v_item->>'title', '')) = '';
      exit when jsonb_array_length(v_portfolio) = 6;
      v_pprice := case when jsonb_typeof(v_item->'price') = 'number' then (v_item->>'price')::numeric end;
      v_portfolio := v_portfolio || jsonb_strip_nulls(jsonb_build_object(
        'id', coalesce(nullif(v_item->>'id', ''), 'pf-' || substr(md5(random()::text), 1, 8)),
        'title', left(btrim(v_item->>'title'), 60),
        'caption', left(btrim(coalesce(v_item->>'caption', '')), 120),
        'emoji', coalesce(nullif(v_item->>'emoji', ''), '✨'),
        'tone', case when v_item->>'tone' in ('orange','sky','grass','sun','red','ink') then v_item->>'tone' else 'sky' end,
        'photo', case when (v_item->>'photo') like '/freelance/%' then v_item->>'photo' end,
        'price', case when v_pprice between 1 and 100000 then round(v_pprice)::int end));
    end loop;
  end if;

  return jsonb_build_object(
    'category', v_cat,
    'custom_type', case when v_cat = 'other' then v_custom end,
    'tags', to_jsonb(v_tags),
    'mode', v_mode,
    'area', case when v_mode = 'online' then null else v_area end,
    'title', v_title,
    'summary', v_summary,
    'description', v_desc,
    -- อีโมจิ: ไม่ใช่ตัวอักษร/ตัวเลข และสั้น ไม่งั้นใช้ ✨ (เหมือน EMOJI_OK)
    'emoji', case when v_emoji <> '' and char_length(v_emoji) <= 8 and v_emoji !~ '[[:alnum:][:space:]]' then v_emoji else '✨' end,
    'tone', case when v_tone in ('orange','sky','grass','sun','red','ink') then v_tone else 'sky' end,
    'min_price', round(v_price)::int,
    'days', round(v_days)::int,
    'includes', to_jsonb(v_includes),
    'portfolio', v_portfolio);
end $$;

-- เปิดบริการใหม่: ต้องเป็นนักศึกษา มจธ. ที่ยืนยันบัตรแล้ว (สิทธิ์ run เหมือนรับงาน)
create or replace function public.create_gig(p_actor uuid, p_input jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare v jsonb; v_id text;
begin
  perform _require(p_actor, 'run');
  v := _gig_input(p_input);
  insert into gigs (owner_id, category, custom_type, tags, mode, area, title, summary, description, emoji, tone, min_price, days, includes, portfolio, response_hours)
  values (p_actor, v->>'category', v->>'custom_type', array(select jsonb_array_elements_text(v->'tags')), v->>'mode', v->>'area',
          v->>'title', v->>'summary', v->>'description', v->>'emoji', v->>'tone', (v->>'min_price')::int, (v->>'days')::int,
          array(select jsonb_array_elements_text(v->'includes')), v->'portfolio', 2)
  returning id into v_id;
  return v_id;
end $$;

-- บริการของฉัน (ล็อกแถวไว้แก้)
create or replace function public._my_gig(p_actor uuid, p_id text)
returns gigs language plpgsql security definer set search_path = public as $$
declare g gigs;
begin
  select * into g from gigs where id = p_id for update;
  if not found then raise exception 'ไม่พบบริการนี้'; end if;
  if g.owner_id <> p_actor then raise exception 'แก้ได้เฉพาะบริการของคุณ'; end if;
  return g;
end $$;

create or replace function public.update_gig(p_actor uuid, p_id text, p_input jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v jsonb; g gigs;
begin
  perform _require(p_actor);
  g := _my_gig(p_actor, p_id);
  v := _gig_input(p_input);
  update gigs set category = v->>'category', custom_type = v->>'custom_type', tags = array(select jsonb_array_elements_text(v->'tags')),
    mode = v->>'mode', area = v->>'area', title = v->>'title', summary = v->>'summary', description = v->>'description',
    emoji = v->>'emoji', tone = v->>'tone', min_price = (v->>'min_price')::int, days = (v->>'days')::int,
    includes = array(select jsonb_array_elements_text(v->'includes')), portfolio = v->'portfolio', updated_at = now()
  where id = g.id;
end $$;

-- พักรับงานชั่วคราว / เปิดรับงานอีกครั้ง (พักแล้วไม่ขึ้นในรายการ แต่ลิงก์เดิมยังเปิดได้)
create or replace function public.set_gig_status(p_actor uuid, p_id text, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare g gigs;
begin
  perform _require(p_actor);
  if p_status is null or p_status not in ('active','paused') then raise exception 'สถานะไม่ถูกต้อง'; end if;
  g := _my_gig(p_actor, p_id);
  update gigs set status = p_status, updated_at = now() where id = g.id;
end $$;

revoke execute on function public._gig_input(jsonb), public.create_gig(uuid, jsonb), public._my_gig(uuid, text),
  public.update_gig(uuid, text, jsonb), public.set_gig_status(uuid, text, text) from public, anon, authenticated;
grant execute on function public._gig_input(jsonb), public.create_gig(uuid, jsonb), public._my_gig(uuid, text),
  public.update_gig(uuid, text, jsonb), public.set_gig_status(uuid, text, text) to service_role;
