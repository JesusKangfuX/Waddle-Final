-- Waddle · migration 1: ตารางหลัก (ผู้ใช้ งาน คำขอ/ข้อเสนอ แชท แจ้งเตือน รายงาน)
-- แปลงจาก lib/data/types.ts · ข้อตกลงดู docs/BACKEND.md
-- ค่าที่มีได้ไม่กี่แบบใช้ text + check (แก้ง่ายกว่า enum)

/* ---------- id แบบมีคำนำหน้า เหมือน mock: t-…, rq-…, th-… ---------- */
create or replace function public.gen_id(prefix text)
returns text language sql volatile set search_path = public as $$
  select prefix || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 10)
$$;

/* ================================================================== */
/* ผู้ใช้                                                              */
/* ================================================================== */

-- ข้อมูลที่คนอื่นเห็นได้ (UserSummary)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  faculty text not null default '',
  year smallint check (year between 1 and 8),
  tone text not null default 'orange' check (tone in ('orange','sky','grass','sun','red','ink')),
  bio text check (char_length(bio) <= 160),
  avatar text,
  rating numeric(2,1) not null default 0 check (rating between 0 and 5),
  review_count integer not null default 0,
  ant_jobs_done integer not null default 0,
  requests_done integer not null default 0,
  -- ผ่านการยืนยันตัวตนขั้นสุดท้ายแล้ว (คน มจธ. = บัตรนักศึกษา · คนนอก = บัตรประชาชน)
  verified boolean not null default false,
  is_admin boolean not null default false,
  joined_at timestamptz not null default now()
);

-- การยืนยันตัวตน (เห็นเฉพาะเจ้าของและแอดมิน) — FR-25..27
create table public.accounts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  type text not null check (type in ('kmutt','external')),
  email text,
  email_verified boolean not null default false,
  phone text,
  student_id text check (student_id ~ '^[0-9]{11}$'),
  student_card text not null default 'none' check (student_card in ('none','pending','approved','rejected')),
  id_card text not null default 'none' check (id_card in ('none','pending','approved','rejected')),
  linked_google boolean not null default false,
  linked_facebook boolean not null default false,
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

-- คิวตรวจเอกสาร · รูปลบหลังตรวจ เก็บแค่ผล ผู้ตรวจ วันที่ (FR-30)
create table public.verification_requests (
  id text primary key default public.gen_id('vr'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('student_card','id_card')),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  student_id text,
  id_last4 text check (id_last4 ~ '^[0-9]{4}$'),
  doc_paths text[] not null default '{}',
  submitted_at timestamptz not null default now(),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  reason text
);
create unique index verification_one_pending on public.verification_requests (user_id, kind) where status = 'pending';

-- สถานะส่วนตัวในแอป (Session ใน types.ts)
create table public.user_prefs (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null default 'user' check (role in ('user','ant')),
  ant_online boolean not null default false,
  pinned_thread_ids text[] not null default '{}' check (cardinality(pinned_thread_ids) <= 5),
  nicknames jsonb not null default '{}'::jsonb,
  evolution jsonb
);

create table public.user_blocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);

/* ================================================================== */
/* สถานที่                                                             */
/* ================================================================== */
create table public.pickup_points (
  id text primary key,
  name text not null,
  area text not null default '',
  hint text not null default '',
  map_x numeric not null default 50,
  map_y numeric not null default 50,
  is_example boolean not null default true
);

/* ================================================================== */
/* งาน (Task) — ลำดับสถานะดู D-019                                    */
/* ================================================================== */
create table public.tasks (
  id text primary key default public.gen_id('t'),
  kind text not null check (kind in ('food','parcel','gift','laundry','library','market','custom')),
  title text not null check (char_length(title) between 1 and 80),
  status text not null default 'open'
    check (status in ('open','awaiting_payment','paid','in_progress','delivered','released','disputed','cancelled','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  requester_id uuid not null references public.profiles(id),
  ant_id uuid references public.profiles(id),
  store_id text,          -- FK เพิ่มใน migration 2
  listing_id text,        -- FK เพิ่มใน migration 2
  round_id text,          -- FK เพิ่มใน migration 2
  pickup_label text not null,
  pickup_point_id text references public.pickup_points(id),
  dropoff_label text not null,
  dropoff_point_id text references public.pickup_points(id),
  -- เงินเป็นบาทเต็ม คำนวณในฟังก์ชันเท่านั้น (NFR-06) · total คำนวณจากสองช่องนี้เสมอ
  items_total integer not null default 0 check (items_total >= 0),
  fee integer not null default 0 check (fee >= 0),
  total integer generated always as (items_total + fee) stored,
  handoff_photo text,
  expires_at timestamptz,
  closed_reason text,
  note text check (char_length(note) <= 400),
  eta_min integer check (eta_min between 0 and 1440),
  thread_id text,         -- FK เพิ่มด้านล่าง
  request_id text,        -- FK เพิ่มด้านล่าง
  offer_id text,          -- FK เพิ่มด้านล่าง
  laundry jsonb,
  library jsonb,
  parcel jsonb,
  gift jsonb,
  check (ant_id is null or ant_id <> requester_id),
  check (status <> 'open' or ant_id is null),
  check (status not in ('awaiting_payment','paid','in_progress','delivered','released') or ant_id is not null)
);
create index tasks_requester on public.tasks (requester_id, created_at desc);
create index tasks_ant on public.tasks (ant_id, created_at desc);
create index tasks_open on public.tasks (status, expires_at) where status = 'open';

-- เบอร์และเลขห้อง: แยกตารางเพื่อให้ RLS ซ่อนได้จนกว่าจะจ่ายเงิน (D-019, NFR-05)
create table public.task_private (
  task_id text primary key references public.tasks(id) on delete cascade,
  contact_phone text not null default '',
  dropoff_detail text check (char_length(dropoff_detail) <= 200)
);

create table public.task_items (
  id bigint generated always as identity primary key,
  task_id text not null references public.tasks(id) on delete cascade,
  position smallint not null,
  name text not null check (char_length(name) between 1 and 80),
  qty integer not null check (qty between 1 and 99),
  price integer not null check (price between 0 and 5000),
  detail text check (char_length(detail) <= 200),
  unique (task_id, position)
);

-- ไทม์ไลน์ (TaskTimelineEntry)
create table public.task_events (
  id bigint generated always as identity primary key,
  task_id text not null references public.tasks(id) on delete cascade,
  status text not null,
  at timestamptz not null default clock_timestamp()
);
create index task_events_task on public.task_events (task_id, at);

-- มดถอนตัว/ถูกเปลี่ยน (RunnerChange, D-021)
create table public.runner_changes (
  id bigint generated always as identity primary key,
  task_id text not null references public.tasks(id) on delete cascade,
  ant_id uuid not null references public.profiles(id),
  at timestamptz not null default now(),
  by text not null check (by in ('ant','requester')),
  reason text not null check (reason in ('emergency','busy','requester_asked','unsafe','other','replaced')),
  note text check (char_length(note) <= 300)
);

create table public.disputes (
  task_id text primary key references public.tasks(id) on delete cascade,
  reason text not null check (reason in ('not_received','wrong_item','damaged','behavior','other')),
  detail text not null default '' check (char_length(detail) <= 1000),
  opened_at timestamptz not null default now(),
  opened_by uuid not null references public.profiles(id),
  resolution text check (resolution in ('refund_user','release_ant')),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles(id)
);

-- รีวิวหลังจบงาน: ฝั่งละ 1 ครั้งต่องาน
create table public.reviews (
  id text primary key default public.gen_id('rv'),
  task_id text not null references public.tasks(id) on delete cascade,
  from_id uuid not null references public.profiles(id),
  to_id uuid not null references public.profiles(id),
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 400),
  at timestamptz not null default now(),
  unique (task_id, from_id),
  check (from_id <> to_id)
);
create index reviews_to on public.reviews (to_id, at desc);

-- กระเป๋าเงิน (DEMO escrow) ของมด: hold → release หรือ refund
create table public.wallet_entries (
  id text primary key default public.gen_id('w'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  task_id text not null references public.tasks(id) on delete cascade,
  label text not null,
  amount integer not null check (amount >= 0),
  kind text not null check (kind in ('hold','release','refund')),
  at timestamptz not null default now()
);
create index wallet_user on public.wallet_entries (user_id, at desc);
create unique index wallet_one_per_task on public.wallet_entries (task_id, user_id);

/* ================================================================== */
/* ประกาศขอยืม + ข้อเสนอราคา (D-025)                                  */
/* ================================================================== */
create table public.service_requests (
  id text primary key default public.gen_id('rq'),
  requester_id uuid not null references public.profiles(id),
  category text not null check (category in ('buy','deliver','carry','queue','print','borrow','other')),
  title text not null check (char_length(title) between 4 and 80),
  detail text not null default '' check (char_length(detail) <= 400),
  place_label text not null,
  place_point_id text references public.pickup_points(id),
  urgency text not null check (urgency in ('30m','today','week')),
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  expires_at timestamptz not null,
  budget integer check (budget between 5 and 500),
  status text not null default 'open' check (status in ('open','matched','expired','removed')),
  moderation jsonb not null default '{"level":"ok","reasons":[],"matched":[],"categories":[]}'::jsonb,
  accepted_offer_id text,
  task_id text references public.tasks(id) on delete set null
);
create index requests_board on public.service_requests (status, expires_at);
create index requests_requester on public.service_requests (requester_id, created_at desc);

/* ================================================================== */
/* แชท                                                                 */
/* ================================================================== */
create table public.chat_threads (
  id text primary key default public.gen_id('th'),
  task_id text references public.tasks(id) on delete set null,
  listing_id text,        -- FK เพิ่มใน migration 2
  request_id text references public.service_requests(id) on delete set null,
  lost_found_id text,     -- FK เพิ่มใน migration 2
  title text not null,
  created_at timestamptz not null default now(),
  last_message text not null default '',
  last_at timestamptz not null default now()
);

create table public.thread_members (
  thread_id text not null references public.chat_threads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index thread_members_user on public.thread_members (user_id);

create table public.offers (
  id text primary key default public.gen_id('of'),
  request_id text not null references public.service_requests(id) on delete cascade,
  ant_id uuid not null references public.profiles(id),
  price integer not null check (price between 5 and 500),
  eta_min integer not null check (eta_min between 5 and 1440),
  message text not null default '' check (char_length(message) <= 300),
  status text not null default 'active'
    check (status in ('active','superseded','accepted','declined','closed','withdrawn')),
  created_at timestamptz not null default now(),
  thread_id text not null references public.chat_threads(id) on delete cascade
);
-- ข้อเสนอที่ active ได้ 1 อันต่อคนต่อประกาศ
create unique index offers_one_active on public.offers (request_id, ant_id) where status = 'active';
create index offers_request on public.offers (request_id, created_at);

create table public.messages (
  id text primary key default public.gen_id('msg'),
  thread_id text not null references public.chat_threads(id) on delete cascade,
  sender_id uuid references public.profiles(id),   -- null = ข้อความระบบ
  text text not null default '' check (char_length(text) <= 2000),
  at timestamptz not null default clock_timestamp(),
  offer_id text references public.offers(id) on delete set null,
  voice_path text,
  voice_duration smallint check (voice_duration between 1 and 60)
);
create index messages_thread on public.messages (thread_id, at);

alter table public.tasks
  add constraint tasks_thread_fk foreign key (thread_id) references public.chat_threads(id) on delete set null,
  add constraint tasks_request_fk foreign key (request_id) references public.service_requests(id) on delete set null,
  add constraint tasks_offer_fk foreign key (offer_id) references public.offers(id) on delete set null;
alter table public.service_requests
  add constraint requests_offer_fk foreign key (accepted_offer_id) references public.offers(id) on delete set null;

/* ================================================================== */
/* แจ้งเตือน รายงาน บันทึกการคัดกรอง                                  */
/* ================================================================== */
create table public.notifications (
  id text primary key default public.gen_id('n'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'task' check (kind in ('task','chat','market','activity','system')),
  title text not null,
  body text not null default '',
  at timestamptz not null default clock_timestamp(),
  read boolean not null default false,
  href text not null default '/'
);
create index notifications_user on public.notifications (user_id, at desc);

create table public.reports (
  id text primary key default public.gen_id('rp'),
  reporter_id uuid not null references public.profiles(id),
  target_type text not null check (target_type in ('task','user','listing','message','lostfound')),
  target_id text not null,
  reason text not null check (reason in ('unsafe','prohibited_item','academic_dishonesty','harassment','scam','other')),
  detail text not null default '' check (char_length(detail) <= 1000),
  at timestamptz not null default now(),
  status text not null default 'open' check (status in ('open','reviewing','closed'))
);

create table public.moderation_log (
  id text primary key default public.gen_id('ml'),
  at timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete set null,
  where_label text not null,
  excerpt text not null default '',
  reasons text[] not null default '{}',
  categories text[] not null default '{}',
  source text not null default 'rules' check (source in ('rules','typhoon','gemini'))
);
create index moderation_log_at on public.moderation_log (at desc);
