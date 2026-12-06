-- Waddle · migration 8900: แก้ตามผล Supabase advisors (security + performance) บนโปรเจกต์จริง
-- ต้องรันหลัง 800 และก่อน 9000 (9000 คุมสิทธิ์ฟังก์ชันทั้งหมด ต้องอยู่ท้ายสุดเสมอ)
-- ไม่มีคำสั่ง drop/delete ใด ๆ — ใช้ alter/revoke/create index if not exists ทั้งไฟล์ รันซ้ำได้

/* ---------- 1. สิทธิ์ของวิว + default privileges ---------- */
-- โปรเจกต์จริงยังมี default privileges ของ role postgres ที่ให้ anon/authenticated ได้ทุกสิทธิ์
-- กับตาราง/วิว/sequence ใหม่ใน public → วิวที่สร้างหลัง revoke ใน 400 ได้ INSERT/UPDATE/DELETE/TRUNCATE ติดมาด้วย
revoke all on public.task_view, public.thread_view, public.user_summary_view from anon, authenticated;
grant select on public.task_view, public.thread_view to authenticated;
grant select on public.user_summary_view to anon, authenticated;

-- ปิดต้นเหตุ: ตาราง/วิว/sequence/ฟังก์ชันที่สร้างใหม่ใน public จะไม่ได้สิทธิ์อัตโนมัติอีก (ต้อง grant เองตามหลักใน 400/9000)
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon, authenticated;

/* ---------- 2. function_search_path_mutable ---------- */
-- ฟังก์ชันคำนวณล้วน ไม่แตะตาราง → ใช้ search_path ว่างได้ (pg_catalog ถูกค้นเสมอ)
alter function public._wait_minutes(text) set search_path = '';
alter function public._urgency_minutes(text) set search_path = '';
alter function public._pricing(text) set search_path = '';
alter function public._is_kmutt_email(text) set search_path = '';
alter function public._wait_text(integer) set search_path = '';

/* ---------- 3. auth_rls_initplan: เรียก auth.uid() ครั้งเดียวต่อคิวรี ไม่ใช่ทุกแถว ---------- */
-- เงื่อนไขเหมือนใน 400 ทุกตัว แค่ห่อ auth.uid() ด้วย (select ...)
alter policy own_or_admin on public.accounts
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy own_or_admin on public.verification_requests
  using (user_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy own on public.user_prefs using (user_id = (select auth.uid()));
alter policy own on public.user_blocks using (user_id = (select auth.uid()));
alter policy own on public.wallet_entries using (user_id = (select auth.uid()));
alter policy own on public.notifications using (user_id = (select auth.uid()));
alter policy own on public.carts using (user_id = (select auth.uid()));
alter policy own_or_admin on public.reports
  using (reporter_id = (select auth.uid()) or public.is_admin((select auth.uid())));
alter policy admin_only on public.moderation_log using (public.is_admin((select auth.uid())));

alter policy task_visible on public.tasks using (
  requester_id = (select auth.uid())
  or ant_id = (select auth.uid())
  or status = 'open'
  or public.is_admin((select auth.uid()))
  or exists (select 1 from public.stores s where s.id = tasks.store_id and s.owner_id = (select auth.uid()))
);

alter policy contact_after_payment on public.task_private using (
  exists (
    select 1 from public.tasks t
    where t.id = task_private.task_id
      and (t.requester_id = (select auth.uid())
        or public.is_admin((select auth.uid()))
        or (t.ant_id = (select auth.uid()) and t.status in ('paid','in_progress','delivered','disputed')))
  )
);

alter policy request_visible on public.service_requests using (
  requester_id = (select auth.uid())
  or status = 'open'
  or public.is_admin((select auth.uid()))
  or public.has_offer_on(id)
);

alter policy offer_visible on public.offers using (
  ant_id = (select auth.uid())
  or public.is_admin((select auth.uid()))
  or public.owns_request(request_id)
);

/* ---------- 4. unindexed_foreign_keys: index ครอบทุก FK ที่ยังไม่มี ---------- */
create index if not exists activities_host_id_idx on public.activities (host_id);
create index if not exists activity_participants_user_id_idx on public.activity_participants (user_id);
create index if not exists carts_pickup_point_id_idx on public.carts (pickup_point_id);
create index if not exists carts_round_id_idx on public.carts (round_id);
create index if not exists carts_store_id_idx on public.carts (store_id);
create index if not exists chat_threads_listing_id_idx on public.chat_threads (listing_id);
create index if not exists chat_threads_lost_found_id_idx on public.chat_threads (lost_found_id);
create index if not exists chat_threads_request_id_idx on public.chat_threads (request_id);
create index if not exists chat_threads_task_id_idx on public.chat_threads (task_id);
create index if not exists disputes_opened_by_idx on public.disputes (opened_by);
create index if not exists disputes_resolved_by_idx on public.disputes (resolved_by);
create index if not exists listings_pickup_point_id_idx on public.listings (pickup_point_id);
create index if not exists lost_found_poster_id_idx on public.lost_found (poster_id);
create index if not exists messages_offer_id_idx on public.messages (offer_id);
create index if not exists messages_sender_id_idx on public.messages (sender_id);
create index if not exists moderation_log_user_id_idx on public.moderation_log (user_id);
create index if not exists offers_ant_id_idx on public.offers (ant_id);
create index if not exists offers_thread_id_idx on public.offers (thread_id);
create index if not exists order_rounds_ant_id_idx on public.order_rounds (ant_id);
create index if not exists order_rounds_pickup_point_id_idx on public.order_rounds (pickup_point_id);
create index if not exists order_rounds_store_id_idx on public.order_rounds (store_id);
create index if not exists profile_reviews_from_id_idx on public.profile_reviews (from_id);
create index if not exists reports_reporter_id_idx on public.reports (reporter_id);
create index if not exists reviews_from_id_idx on public.reviews (from_id);
create index if not exists runner_changes_ant_id_idx on public.runner_changes (ant_id);
create index if not exists runner_changes_task_id_idx on public.runner_changes (task_id);
create index if not exists service_requests_accepted_offer_id_idx on public.service_requests (accepted_offer_id);
create index if not exists service_requests_place_point_id_idx on public.service_requests (place_point_id);
create index if not exists service_requests_task_id_idx on public.service_requests (task_id);
create index if not exists stores_pickup_point_id_idx on public.stores (pickup_point_id);
create index if not exists tasks_dropoff_point_id_idx on public.tasks (dropoff_point_id);
create index if not exists tasks_listing_id_idx on public.tasks (listing_id);
create index if not exists tasks_offer_id_idx on public.tasks (offer_id);
create index if not exists tasks_pickup_point_id_idx on public.tasks (pickup_point_id);
create index if not exists tasks_request_id_idx on public.tasks (request_id);
create index if not exists tasks_round_id_idx on public.tasks (round_id);
create index if not exists tasks_store_id_idx on public.tasks (store_id);
create index if not exists tasks_thread_id_idx on public.tasks (thread_id);
create index if not exists user_blocks_blocked_id_idx on public.user_blocks (blocked_id);
create index if not exists verification_requests_reviewed_by_idx on public.verification_requests (reviewed_by);
