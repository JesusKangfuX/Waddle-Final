-- Waddle · migration v2-1: รูปร่างข้อมูลตาม frontend ใหม่ (Modhiw-main 7 ธ.ค. · D-039…D-119)
-- เพิ่มคอลัมน์/ตาราง และขยายข้อจำกัดที่ข้อมูลร้านจริง (เมนูจากเว็บแบรนด์ D-092/D-116) เกิน
-- ขอบเขตที่ผู้ใช้กรอกเองยังตรวจใน RPC เหมือนเดิม · รันซ้ำได้ ไม่มีคำสั่งลบข้อมูล

-- ---------- ผู้ใช้ ----------
alter table public.profiles add column if not exists username text;
create unique index if not exists profiles_username_key on public.profiles (lower(username)) where username is not null;
alter table public.profiles drop constraint if exists profiles_username_check;
alter table public.profiles add constraint profiles_username_check check (username is null or username ~ '^[a-z0-9_.]{3,20}$');

-- โหมดที่ 3 "ร้านค้า" (D-115)
alter table public.user_prefs drop constraint if exists user_prefs_role_check;
alter table public.user_prefs add constraint user_prefs_role_check check (role in ('user', 'ant', 'shop'));
-- ร้าน/เมนูที่กดหัวใจ
alter table public.user_prefs add column if not exists favorite_store_ids text[] not null default '{}';
alter table public.user_prefs add column if not exists favorite_item_ids text[] not null default '{}';

-- ---------- จุดนัดรับที่ผู้ใช้กรอกเอง (D-082) ----------
alter table public.pickup_points add column if not exists owner_id uuid references public.profiles(id) on delete cascade;
create index if not exists pickup_points_owner_id_idx on public.pickup_points (owner_id) where owner_id is not null;

-- ---------- ร้าน เมนู (เมนูจริงจากแบรนด์ · โรงอาหาร · ผู้ช่วยร้าน) ----------
alter table public.stores add column if not exists photo text;
alter table public.stores add column if not exists canteen text;
alter table public.stores add column if not exists counter_emoji text;
alter table public.stores add column if not exists staff_ids uuid[] not null default '{}';
alter table public.stores add column if not exists host_id uuid references public.profiles(id) on delete set null;
alter table public.stores add column if not exists logo text;
alter table public.stores add column if not exists banner text;
alter table public.stores drop constraint if exists stores_canteen_check;
alter table public.stores add constraint stores_canteen_check check (canteen is null or canteen in ('girls', 'boys', 'kfc', 'cb', 'campus'));
alter table public.stores drop constraint if exists stores_name_check;
alter table public.stores add constraint stores_name_check check (char_length(name) between 2 and 80);
alter table public.stores drop constraint if exists stores_tagline_check;
alter table public.stores add constraint stores_tagline_check check (char_length(tagline) <= 240);
alter table public.stores drop constraint if exists stores_fee_check;
alter table public.stores add constraint stores_fee_check check (fee between 0 and 200);
create index if not exists stores_host_id_idx on public.stores (host_id);

alter table public.menu_items add column if not exists pic jsonb;
alter table public.menu_items add column if not exists custom boolean not null default false;
alter table public.menu_items add column if not exists photo text;
alter table public.menu_items drop constraint if exists menu_items_name_check;
alter table public.menu_items add constraint menu_items_name_check check (char_length(name) between 1 and 120);
alter table public.menu_items drop constraint if exists menu_items_description_check;
alter table public.menu_items add constraint menu_items_description_check check (char_length(description) <= 600);
alter table public.menu_items drop constraint if exists menu_items_price_check;
alter table public.menu_items add constraint menu_items_price_check check (price between 0 and 5000);

-- ---------- หน้าร้านบนโปรไฟล์: ธีมแบนเนอร์เพิ่ม ----------
alter table public.storefronts drop constraint if exists storefronts_theme_check;
alter table public.storefronts add constraint storefronts_theme_check check (theme in ('orange', 'pink', 'sky', 'mint', 'grape', 'sun', 'sunset', 'ocean', 'forest', 'night', 'peach', 'lilac'));

-- ---------- งาน ----------
-- คนฝากไม่ตั้งค่าหิ้ว → คนรับงานเสนอราคา (D-057) · แก้ไขงาน (D-071) · ส่งมอบแบบวางไว้ + โอนอัตโนมัติ (D-101)
alter table public.tasks add column if not exists open_price boolean not null default false;
alter table public.tasks add column if not exists was_open_price boolean not null default false;
alter table public.tasks add column if not exists suggested_fee integer;
alter table public.tasks add column if not exists request_category text;
alter table public.tasks add column if not exists print jsonb;
alter table public.tasks add column if not exists edited_at timestamptz;
alter table public.tasks add column if not exists handoff text;
alter table public.tasks add column if not exists auto_release_at timestamptz;
alter table public.tasks add column if not exists auto_released boolean not null default false;
alter table public.tasks drop constraint if exists tasks_handoff_check;
alter table public.tasks add constraint tasks_handoff_check check (handoff is null or handoff in ('hand', 'drop'));
alter table public.tasks drop constraint if exists tasks_request_category_check;
alter table public.tasks add constraint tasks_request_category_check check (request_category is null or request_category in ('buy', 'deliver', 'carry', 'queue', 'print', 'borrow', 'other'));
alter table public.tasks drop constraint if exists tasks_title_check;
alter table public.tasks add constraint tasks_title_check check (char_length(title) between 1 and 120);
create index if not exists tasks_auto_release_idx on public.tasks (auto_release_at) where status = 'delivered' and auto_release_at is not null;

-- ข้อเสนอค่าหิ้วของคนรับงานต่องานในมอที่ยังไม่มีคนรับ (D-054 · D-057)
create table if not exists public.task_bids (
  id text primary key default public.gen_id('bd'),
  task_id text not null references public.tasks(id) on delete cascade,
  ant_id uuid not null references public.profiles(id) on delete cascade,
  fee integer not null check (fee between 1 and 2000),
  message text check (char_length(message) <= 300),
  at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'accepted', 'declined', 'withdrawn', 'closed'))
);
create index if not exists task_bids_task_id_idx on public.task_bids (task_id);
create index if not exists task_bids_ant_id_idx on public.task_bids (ant_id);
-- เสนอได้ครั้งละ 1 ข้อเสนอที่ active ต่อคนต่องาน (เสนอซ้ำ = แก้ข้อเสนอเดิม)
create unique index if not exists task_bids_one_active on public.task_bids (task_id, ant_id) where status = 'active';
alter table public.task_bids enable row level security;
grant select on public.task_bids to authenticated;
drop policy if exists task_bids_read on public.task_bids;
-- เห็นได้: คนเสนอเอง หรือเจ้าของงาน
create policy task_bids_read on public.task_bids for select to authenticated using (
  ant_id = (select auth.uid())
  or exists (select 1 from public.tasks t where t.id = task_bids.task_id and t.requester_id = (select auth.uid()))
);

-- ---------- แชทกลุ่มของกิจกรรม ----------
alter table public.chat_threads add column if not exists activity_id text references public.activities(id) on delete cascade;
create unique index if not exists chat_threads_activity_id_key on public.chat_threads (activity_id) where activity_id is not null;

-- ---------- ลำดับตามข้อมูลตัวอย่าง (หน้าจอเรียงเหมือน mock) ----------
alter table public.stores add column if not exists seed_order integer;
alter table public.menu_items add column if not exists seed_order integer;
alter table public.pickup_points add column if not exists seed_order integer;

-- จุดนัดรับที่ผู้ใช้กรอกเอง เห็นเฉพาะเจ้าของ
drop policy if exists read_all on public.pickup_points;
drop policy if exists pickup_points_read on public.pickup_points;
create policy pickup_points_read on public.pickup_points for select using (owner_id is null or owner_id = (select auth.uid()));

-- ตลาด: แก้ราคาได้ ฿1–100,000 · ประกาศขอยืม: งบ ฿1–500 (ตาม mock)
alter table public.listings drop constraint if exists listings_price_check;
alter table public.listings add constraint listings_price_check check (price between 1 and 100000);
alter table public.service_requests drop constraint if exists service_requests_budget_check;
alter table public.service_requests add constraint service_requests_budget_check check (budget between 1 and 500);
