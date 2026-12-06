-- Waddle · migration 2: ร้าน เมนู ตลาด หน้าร้าน กิจกรรม ของหาย
-- ส่วนนี้ frontend ยังใช้ mock ได้ (hybrid) แต่มีตารางไว้ให้ย้ายทีละส่วน

create table public.stores (
  id text primary key default public.gen_id('st'),
  name text not null check (char_length(name) between 3 and 40),
  category text not null check (category in ('rice','noodle','drink','snack','healthy','dessert')),
  tagline text not null default '' check (char_length(tagline) <= 80),
  location text not null default '',
  rating numeric(2,1) not null default 0 check (rating between 0 and 5),
  rating_count integer not null default 0,
  eta_min integer not null default 15 check (eta_min between 0 and 240),
  fee integer not null default 10 check (fee between 0 and 100),
  distance_m integer not null default 0,
  is_open boolean not null default true,
  open_hours text not null default '',
  tone text not null default 'orange' check (tone in ('orange','sky','grass','sun','red','ink')),
  is_example boolean not null default false,
  -- ร้านของนักศึกษา: 1 คน มจธ. ต่อ 1 ร้าน (FR-31)
  owner_id uuid unique references public.profiles(id) on delete cascade,
  homemade boolean not null default false,
  preorder boolean not null default false,
  delivery text check (delivery in ('pickup','runner')),
  pickup_point_id text references public.pickup_points(id),
  allergens text check (char_length(allergens) <= 200),
  created_at timestamptz not null default now(),
  -- อาหารทำเองต้องระบุสารก่อภูมิแพ้ (FR-32)
  check (not homemade or coalesce(char_length(trim(allergens)), 0) > 0)
);

create table public.menu_items (
  id text primary key default public.gen_id('m'),
  store_id text not null references public.stores(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 50),
  description text not null default '' check (char_length(description) <= 200),
  price integer not null check (price between 5 and 500),
  section text not null default 'เมนู',
  art text not null default 'rice' check (art in ('rice','noodle','drink','snack','healthy','dessert')),
  popular boolean not null default false,
  sold_out boolean not null default false,
  option_groups jsonb not null default '[]'::jsonb,   -- MenuOptionGroup[]
  stock integer check (stock between 0 and 999),        -- null = ไม่จำกัด
  allergens text,
  sold_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index menu_items_store on public.menu_items (store_id);

create table public.order_rounds (
  id text primary key default public.gen_id('rd'),
  store_id text not null references public.stores(id) on delete cascade,
  ant_id uuid not null references public.profiles(id) on delete cascade,
  depart_at timestamptz not null,
  slots_left integer not null default 0 check (slots_left >= 0),
  pickup_point_id text references public.pickup_points(id),
  fee_share integer not null default 0 check (fee_share between 0 and 100)
);

create table public.carts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  store_id text references public.stores(id) on delete set null,
  lines jsonb not null default '[]'::jsonb,            -- CartLine[]
  pickup_point_id text references public.pickup_points(id),
  round_id text references public.order_rounds(id) on delete set null
);

create table public.listings (
  id text primary key default public.gen_id('l'),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  price integer not null check (price between 5 and 50000),
  condition text not null check (condition in ('new','like_new','good','fair')),
  category text not null check (category in ('food','snack','drink','dorm','sticker','stationery','craft','book','electronics','fashion','sport','other')),
  description text not null default '' check (char_length(description) <= 600),
  pickup_point_id text references public.pickup_points(id),
  tone text not null default 'orange' check (tone in ('orange','sky','grass','sun','red','ink')),
  created_at timestamptz not null default now(),
  status text not null default 'available' check (status in ('available','reserved','sold')),
  sold_count integer not null default 0,
  art text check (art in ('rice','noodle','drink','snack','healthy','dessert')),
  is_example boolean not null default false
);
create index listings_seller on public.listings (seller_id);
create index listings_category on public.listings (category, created_at desc);

create table public.storefronts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  theme text not null default 'orange' check (theme in ('orange','pink','sky','mint','grape','sun')),
  banner_image text,
  headline text not null default '' check (char_length(headline) <= 40),
  pinned_ids text[] not null default '{}' check (cardinality(pinned_ids) <= 3),
  sections jsonb not null default '{}'::jsonb,
  base_followers integer not null default 0,
  updated_at timestamptz
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee on public.follows (followee_id);

-- รีวิวบนหน้าโปรไฟล์ (source = profile) · รีวิวหลังจบงานอยู่ตาราง reviews
create table public.profile_reviews (
  id text primary key default public.gen_id('pr'),
  to_id uuid not null references public.profiles(id) on delete cascade,
  from_id uuid not null references public.profiles(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 400),
  tags text[] not null default '{}',
  at timestamptz not null default now(),
  unique (to_id, from_id),
  check (to_id <> from_id)
);

create table public.activities (
  id text primary key default public.gen_id('a'),
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 80),
  category text not null check (category in ('camp','competition','sport','exercise','study_buddy')),
  start_at timestamptz not null,
  place text not null,
  capacity integer not null check (capacity between 2 and 500),
  description text not null default '' check (char_length(description) <= 1000),
  created_at timestamptz not null default now(),
  is_example boolean not null default false
);

create table public.activity_participants (
  activity_id text not null references public.activities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (activity_id, user_id)
);

create table public.lost_found (
  id text primary key default public.gen_id('lf'),
  type text not null check (type in ('lost','found')),
  title text not null check (char_length(title) between 2 and 80),
  description text not null default '' check (char_length(description) <= 600),
  place text not null default '',
  at timestamptz not null default now(),
  poster_id uuid not null references public.profiles(id) on delete cascade,
  valuable boolean not null default false,
  category text not null default 'other' check (category in ('card','electronics','bag','bottle','book','key','other')),
  status text not null default 'open' check (status in ('open','resolved')),
  is_example boolean not null default false
);

alter table public.tasks
  add constraint tasks_store_fk foreign key (store_id) references public.stores(id) on delete set null,
  add constraint tasks_listing_fk foreign key (listing_id) references public.listings(id) on delete set null,
  add constraint tasks_round_fk foreign key (round_id) references public.order_rounds(id) on delete set null;
alter table public.chat_threads
  add constraint threads_listing_fk foreign key (listing_id) references public.listings(id) on delete set null,
  add constraint threads_lostfound_fk foreign key (lost_found_id) references public.lost_found(id) on delete set null;
