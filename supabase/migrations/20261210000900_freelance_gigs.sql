-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 1: บริการ (gig) ที่นักศึกษา มจธ. เปิดรับจ้าง — ทุกคนดูได้ (รวมคนนอกและคนที่ยังไม่ล็อกอิน)
-- ตรงกับ type Gig ใน lib/data/types.ts · การเขียน (สร้าง/แก้/พัก) ทำผ่าน RPC ในขั้นถัดไป จึงยังไม่ให้สิทธิ์เขียนตรง

create table if not exists public.gigs (
  id text primary key default public.gen_id('g'),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('web','design','photo','writing','tutor','cad','it','event','other')),
  custom_type text check (char_length(custom_type) <= 40),
  tags text[] not null default '{}' check (cardinality(tags) <= 5),
  mode text not null default 'online' check (mode in ('online','onsite','both')),
  area text check (char_length(area) <= 120),
  title text not null check (char_length(title) between 1 and 80),
  summary text not null default '' check (char_length(summary) <= 160),
  description text not null default '' check (char_length(description) <= 4000),
  emoji text not null default '💼',
  tone text not null default 'sky',
  min_price integer not null check (min_price between 1 and 100000),
  days integer not null default 3 check (days between 1 and 365),
  includes text[] not null default '{}',
  recent_prices integer[] not null default '{}',
  -- ผลงาน [{id,title,caption,emoji,tone,photo?,price?}] และรีวิวตัวอย่าง [{id,fromId,rating,comment,at}]
  portfolio jsonb not null default '[]'::jsonb,
  reviews jsonb not null default '[]'::jsonb,
  rating numeric(2,1) not null default 0 check (rating between 0 and 5),
  orders_done integer not null default 0 check (orders_done >= 0),
  response_hours integer not null default 2 check (response_hours between 0 and 168),
  status text not null default 'active' check (status in ('active','paused')),
  is_example boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists gigs_owner_id_idx on public.gigs (owner_id);
create index if not exists gigs_category_idx on public.gigs (category) where status = 'active';

alter table public.gigs enable row level security;
create policy gigs_read on public.gigs for select using (true);

revoke all on public.gigs from anon, authenticated;
grant select on public.gigs to anon, authenticated;
