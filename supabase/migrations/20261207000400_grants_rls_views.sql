-- Waddle · migration 4: สิทธิ์ตาราง (GRANT) + RLS + วิวสำหรับหน้าจอ
-- หลักการ (docs/BACKEND.md §3): browser อ่านได้ตาม RLS · เขียนได้เฉพาะผ่านฟังก์ชันที่ service_role เรียก
-- โปรเจกต์ Supabase ที่สร้างหลัง 30 พ.ค. 2026 ไม่ grant ให้ anon/authenticated อัตโนมัติ จึงต้องเขียนเองทั้งหมด

/* ---------- 1. GRANT: เริ่มจากไม่ให้อะไรเลย แล้วเปิดเฉพาะ SELECT ---------- */
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on function public.gen_id(text) to service_role;

-- อ่านได้ทุกคน รวมถึงคนที่ยังไม่ล็อกอิน (หน้าแรก/ตลาด/ร้าน)
grant select on
  public.pickup_points, public.profiles, public.stores, public.menu_items, public.order_rounds,
  public.listings, public.storefronts, public.follows, public.profile_reviews, public.reviews,
  public.activities, public.activity_participants, public.lost_found
to anon, authenticated;

-- อ่านได้เฉพาะคนที่ล็อกอิน (แถวที่เห็นคุมด้วย RLS ด้านล่าง)
grant select on
  public.accounts, public.verification_requests, public.user_prefs, public.user_blocks,
  public.tasks, public.task_private, public.task_items, public.task_events, public.runner_changes,
  public.disputes, public.wallet_entries, public.service_requests, public.offers,
  public.chat_threads, public.thread_members, public.messages, public.notifications,
  public.reports, public.moderation_log, public.carts
to authenticated;

/* ---------- 2. เปิด RLS ทุกตาราง ---------- */
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','accounts','verification_requests','user_prefs','user_blocks','pickup_points',
    'tasks','task_private','task_items','task_events','runner_changes','disputes','reviews','wallet_entries',
    'service_requests','chat_threads','thread_members','offers','messages','notifications','reports','moderation_log',
    'stores','menu_items','order_rounds','carts','listings','storefronts','follows','profile_reviews',
    'activities','activity_participants','lost_found']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

/* ---------- 3. นโยบายการอ่าน (SELECT) ---------- */
-- ข้อมูลสาธารณะ
create policy read_all on public.pickup_points for select using (true);
create policy read_all on public.profiles for select using (true);
create policy read_all on public.stores for select using (true);
create policy read_all on public.menu_items for select using (true);
create policy read_all on public.order_rounds for select using (true);
create policy read_all on public.listings for select using (true);
create policy read_all on public.storefronts for select using (true);
create policy read_all on public.follows for select using (true);
create policy read_all on public.profile_reviews for select using (true);
create policy read_all on public.reviews for select using (true);
create policy read_all on public.activities for select using (true);
create policy read_all on public.activity_participants for select using (true);
create policy read_all on public.lost_found for select using (true);

-- ของตัวเอง (+ แอดมิน)
create policy own_or_admin on public.accounts for select
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy own_or_admin on public.verification_requests for select
  using (user_id = auth.uid() or public.is_admin(auth.uid()));
create policy own on public.user_prefs for select using (user_id = auth.uid());
create policy own on public.user_blocks for select using (user_id = auth.uid());
create policy own on public.wallet_entries for select using (user_id = auth.uid());
create policy own on public.notifications for select using (user_id = auth.uid());
create policy own on public.carts for select using (user_id = auth.uid());
create policy own_or_admin on public.reports for select
  using (reporter_id = auth.uid() or public.is_admin(auth.uid()));
create policy admin_only on public.moderation_log for select using (public.is_admin(auth.uid()));

-- งาน: ผู้ฝาก มด เจ้าของร้าน แอดมิน · งานที่ยังเปิดรอคนรับ = ทุกคนที่ล็อกอินเห็นบนบอร์ด
create policy task_visible on public.tasks for select using (
  requester_id = auth.uid()
  or ant_id = auth.uid()
  or status = 'open'
  or public.is_admin(auth.uid())
  or exists (select 1 from public.stores s where s.id = tasks.store_id and s.owner_id = auth.uid())
);
-- ลูกของงาน: เห็นเมื่อเห็นงาน (subquery ผ่าน RLS ของ tasks อีกชั้น)
create policy via_task on public.task_items for select
  using (exists (select 1 from public.tasks t where t.id = task_items.task_id));
create policy via_task on public.task_events for select
  using (exists (select 1 from public.tasks t where t.id = task_events.task_id));
create policy via_task on public.runner_changes for select
  using (exists (select 1 from public.tasks t where t.id = runner_changes.task_id));
create policy via_task on public.disputes for select
  using (exists (select 1 from public.tasks t where t.id = disputes.task_id));

-- เบอร์/เลขห้อง: ผู้ฝากเห็นของตัวเองเสมอ · มดเห็นหลังผู้ฝากจ่ายแล้วเท่านั้น (D-019, NFR-05)
create policy contact_after_payment on public.task_private for select using (
  exists (
    select 1 from public.tasks t
    where t.id = task_private.task_id
      and (t.requester_id = auth.uid()
        or public.is_admin(auth.uid())
        or (t.ant_id = auth.uid() and t.status in ('paid','in_progress','delivered','disputed')))
  )
);

-- ตัวช่วยกัน RLS วนซ้ำระหว่าง service_requests ↔ offers
create or replace function public.has_offer_on(p_request text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from offers where request_id = p_request and ant_id = auth.uid())
$$;
create or replace function public.owns_request(p_request text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from service_requests where id = p_request and requester_id = auth.uid())
$$;
grant execute on function public.has_offer_on(text), public.owns_request(text) to authenticated, service_role;

-- ประกาศขอยืม: ของตัวเอง · ประกาศที่เปิดอยู่ · มดที่เคยเสนอราคา · แอดมิน
create policy request_visible on public.service_requests for select using (
  requester_id = auth.uid()
  or status = 'open'
  or public.is_admin(auth.uid())
  or public.has_offer_on(id)
);
-- ข้อเสนอ: มดเจ้าของข้อเสนอ หรือเจ้าของประกาศ
create policy offer_visible on public.offers for select using (
  ant_id = auth.uid()
  or public.is_admin(auth.uid())
  or public.owns_request(request_id)
);

-- แชท: เฉพาะสมาชิกในห้อง
create policy member on public.chat_threads for select using (public.is_thread_member(id));
create policy member on public.thread_members for select using (public.is_thread_member(thread_id));
create policy member on public.messages for select using (public.is_thread_member(thread_id));

/* ---------- 4. วิวสำหรับตัวต่อข้อมูล (security_invoker = ใช้ RLS ของคนที่อ่าน) ---------- */

-- งานหนึ่งแถว = Task ใน types.ts (ชื่อคอลัมน์ snake_case)
create or replace view public.task_view with (security_invoker = true) as
select
  t.id, t.kind, t.title, t.status, t.created_at, t.updated_at,
  t.requester_id, t.ant_id, t.store_id, t.listing_id, t.round_id,
  t.pickup_label, t.pickup_point_id, t.dropoff_label, t.dropoff_point_id,
  p.dropoff_detail,
  t.items_total, t.fee, t.total, t.handoff_photo, t.expires_at, t.closed_reason,
  coalesce(p.contact_phone, '') as contact_phone,
  t.note, t.eta_min, t.thread_id, t.request_id, t.offer_id,
  t.laundry, t.library, t.parcel, t.gift,
  coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'name', i.name, 'qty', i.qty, 'price', i.price, 'detail', i.detail)) order by i.position)
    from public.task_items i where i.task_id = t.id), '[]'::jsonb) as items,
  coalesce((select jsonb_agg(jsonb_build_object('status', e.status, 'at', e.at) order by e.at, e.id)
    from public.task_events e where e.task_id = t.id), '[]'::jsonb) as timeline,
  (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'antId', c.ant_id, 'at', c.at, 'by', c.by, 'reason', c.reason, 'note', c.note)) order by c.at)
    from public.runner_changes c where c.task_id = t.id) as runner_history,
  (select jsonb_build_object('id', r.id, 'taskId', r.task_id, 'fromId', r.from_id, 'toId', r.to_id,
      'rating', r.rating, 'comment', r.comment, 'at', r.at)
    from public.reviews r where r.task_id = t.id and r.from_id = t.requester_id) as review,
  (select jsonb_strip_nulls(jsonb_build_object('reason', d.reason, 'detail', d.detail, 'openedAt', d.opened_at,
      'openedBy', d.opened_by, 'resolution', d.resolution, 'resolvedAt', d.resolved_at))
    from public.disputes d where d.task_id = t.id) as dispute
from public.tasks t
left join public.task_private p on p.task_id = t.id;

-- ห้องแชทของฉัน = ChatThread (participant_ids + unread ของคนที่อ่าน)
create or replace view public.thread_view with (security_invoker = true) as
select
  th.id, th.task_id, th.listing_id, th.request_id, th.lost_found_id, th.title,
  th.last_message, th.last_at, th.created_at,
  (select array_agg(m.user_id order by m.user_id) from public.thread_members m where m.thread_id = th.id) as participant_ids,
  (select count(*)::int from public.messages msg
    join public.thread_members me on me.thread_id = msg.thread_id and me.user_id = auth.uid()
    where msg.thread_id = th.id and msg.at > me.last_read_at
      and (msg.sender_id is null or msg.sender_id <> auth.uid())) as unread
from public.chat_threads th;

-- โปรไฟล์ที่ใช้แสดง (UserSummary) — เบอร์ไม่อยู่ในนี้ (เปิดเผยผ่าน task_private เท่านั้น)
create or replace view public.user_summary_view with (security_invoker = true) as
select id, name, faculty, year, tone, rating, review_count, ant_jobs_done, verified, joined_at, bio, avatar
from public.profiles;

grant select on public.task_view, public.thread_view to authenticated;
grant select on public.user_summary_view to anon, authenticated;
grant select on public.task_view, public.thread_view, public.user_summary_view to service_role;
