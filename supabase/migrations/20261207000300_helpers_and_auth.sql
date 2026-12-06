-- Waddle · migration 3: ฟังก์ชันช่วย สิทธิ์ตามการยืนยันตัวตน และสร้างโปรไฟล์อัตโนมัติเมื่อสมัคร
-- ฟังก์ชันขึ้นต้นด้วย _ = ใช้ภายใน ไม่เปิดให้ใครเรียกผ่าน API

-- ฟังก์ชันใหม่ทุกตัวในสคีมา public ไม่ให้ใครเรียกได้จนกว่าจะ grant เอง
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;

/* ================================================================== */
/* สิทธิ์ตามการยืนยันตัวตน — ต้องตรงกับ capabilitiesOf ใน lib/identity.ts */
/* ================================================================== */
-- คน มจธ.: ยืนยันอีเมล → ฝากงานได้ · + บัตรนักศึกษาผ่าน → รับงาน/เปิดร้าน
-- คนนอก : บัตรประชาชนผ่าน → ฝากงาน/สั่งของ · รับงานและเปิดร้านไม่ได้
create or replace function public.can_request(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when a.type = 'kmutt' then a.email_verified else a.id_card = 'approved' end
    from accounts a where a.user_id = p_user), false)
$$;

create or replace function public.can_run(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((
    select a.type = 'kmutt' and a.email_verified and a.student_card = 'approved'
    from accounts a where a.user_id = p_user), false)
$$;

create or replace function public.can_sell(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.can_run(p_user)
$$;

create or replace function public.is_admin(p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = p_user), false)
$$;

-- ใช้ใน RLS: auth.uid() เป็นสมาชิกห้องแชทนี้ไหม (security definer กัน RLS วนซ้ำ)
create or replace function public.is_thread_member(p_thread text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from thread_members where thread_id = p_thread and user_id = auth.uid())
$$;

-- สองคนนี้บล็อกกันอยู่ไหม (ทิศทางใดก็ได้)
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_blocks
    where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a))
$$;

grant execute on function public.can_request(uuid), public.can_run(uuid), public.can_sell(uuid),
  public.is_admin(uuid), public.is_thread_member(text), public.is_blocked_between(uuid, uuid)
  to anon, authenticated, service_role;

-- ตรวจผู้เรียก: มีโปรไฟล์จริง + มีสิทธิ์ตามที่ต้องการ (ข้อความเหมือน CAPABILITY_TEXT)
create or replace function public._require(p_actor uuid, p_cap text default null)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if p_actor is null or not exists (select 1 from profiles where id = p_actor) then
    raise exception 'กรุณาเข้าสู่ระบบก่อน';
  end if;
  if p_cap = 'request' and not can_request(p_actor) then
    raise exception 'ยืนยันตัวตนก่อนฝากงาน';
  elsif p_cap = 'run' and not can_run(p_actor) then
    raise exception 'รับงานได้เฉพาะคน มจธ.';
  elsif p_cap = 'sell' and not can_sell(p_actor) then
    raise exception 'เปิดร้านได้เฉพาะคน มจธ.';
  elsif p_cap = 'admin' and not is_admin(p_actor) then
    raise exception 'เฉพาะแอดมินเท่านั้น';
  end if;
end $$;

/* ================================================================== */
/* ตัวช่วยทั่วไป                                                       */
/* ================================================================== */
create or replace function public._user_name(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select name from profiles where id = p_user), 'มด')
$$;

create or replace function public._notify(p_user uuid, p_title text, p_body text, p_href text, p_kind text default 'task')
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, href)
  select p_user, p_kind, p_title, p_body, p_href where p_user is not null
$$;

-- ข้อความระบบในห้องแชท + อัปเดตข้อความล่าสุดของห้อง
create or replace function public._system_message(p_thread text, p_text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_thread is null then return; end if;
  insert into messages (thread_id, sender_id, text) values (p_thread, null, p_text);
  update chat_threads set last_message = p_text, last_at = clock_timestamp() where id = p_thread;
end $$;

-- เวลารอคนรับงาน (นาที) — ตรงกับ WAIT_MINUTES ใน lib/status.ts
create or replace function public._wait_minutes(p_kind text)
returns integer language sql immutable as $$
  select case p_kind
    when 'food' then 20 when 'laundry' then 60 when 'library' then 60
    else 30 end
$$;

-- เวลารอของประกาศขอยืม — ตรงกับ URGENCY_MIN ใน mock
create or replace function public._urgency_minutes(p_urgency text)
returns integer language sql immutable as $$
  select case p_urgency when '30m' then 30 when 'today' then 480 else 10080 end
$$;

-- อัตราค่าบริการ — ตรงกับ lib/pricing.ts (ทีมเปลี่ยนตัวเลขจริงได้ที่นี่ที่เดียว)
create or replace function public._pricing(p_key text)
returns integer language sql immutable as $$
  select case p_key
    when 'parcel.S' then 15 when 'parcel.M' then 20 when 'parcel.L' then 30
    when 'gift' then 15
    when 'laundry.wash_dry' then 60 when 'laundry.wash_dry_fold' then 80
    when 'laundry.fee' then 20
    when 'library' then 15
    when 'market' then 15
  end
$$;

/* ================================================================== */
/* สมัครสมาชิก → สร้างโปรไฟล์ บัญชี และค่าตั้งต้นอัตโนมัติ             */
/* ================================================================== */
-- อีเมล @kmutt.ac.th (ทุกโดเมนย่อย) = บัญชีคน มจธ. · อื่น ๆ = คนนอก (ดูได้อย่างเดียวจนยืนยันบัตร)
create or replace function public._is_kmutt_email(p_email text)
returns boolean language sql immutable as $$
  select coalesce(p_email ~* '^[^[:space:]@]+@([a-z0-9-]+\.)*kmutt\.ac\.th$', false)
$$;

create or replace function public._handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_provider text := coalesce(new.raw_app_meta_data->>'provider', 'email');
  v_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'ผู้ใช้ใหม่');
  v_kmutt boolean := _is_kmutt_email(new.email);
  v_tones text[] := array['orange','sky','grass','sun','red'];
begin
  insert into profiles (id, name, tone)
  values (new.id, left(v_name, 40), v_tones[1 + floor(random() * 5)::int])
  on conflict (id) do nothing;

  insert into accounts (user_id, type, email, email_verified, phone, linked_google, linked_facebook)
  values (
    new.id,
    case when v_kmutt then 'kmutt' else 'external' end,
    new.email,
    v_kmutt and new.email_confirmed_at is not null,
    new.phone,
    v_provider = 'google',
    v_provider = 'facebook')
  on conflict (user_id) do nothing;

  insert into user_prefs (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end $$;

-- ยืนยันอีเมลภายหลัง (OTP) → อัปเดตสถานะในบัญชี
create or replace function public._handle_user_updated()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null and (old.email_confirmed_at is null or old.email is distinct from new.email) then
    update accounts set
      email = new.email,
      type = case when _is_kmutt_email(new.email) then 'kmutt' else type end,
      email_verified = _is_kmutt_email(new.email) or email_verified,
      updated_at = now()
    where user_id = new.id;
  end if;
  if new.phone is distinct from old.phone and new.phone_confirmed_at is not null then
    update accounts set phone = new.phone, updated_at = now() where user_id = new.id;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public._handle_new_user();

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated after update on auth.users
  for each row execute function public._handle_user_updated();
