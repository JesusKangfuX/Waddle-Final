-- Waddle · migration v2-2: วิวที่หน้าจออ่าน — เพิ่มคอลัมน์ใหม่ต่อท้าย (create or replace view เพิ่มท้ายได้ สิทธิ์เดิมคงอยู่)

-- งาน: ราคาให้เสนอ · ข้อเสนอค่าหิ้ว (RLS ของ task_bids คัดให้: เจ้าของงานเห็นทั้งหมด คนเสนอเห็นของตัวเอง) · ส่งมอบ/โอนอัตโนมัติ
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
    from public.disputes d where d.task_id = t.id) as dispute,
  -- v2
  t.open_price, t.was_open_price, t.suggested_fee, t.request_category, t.print, t.edited_at,
  t.handoff, t.auto_release_at, t.auto_released,
  (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
      'id', b.id, 'antId', b.ant_id, 'fee', b.fee, 'message', b.message, 'at', b.at, 'status', b.status)) order by b.at)
    from public.task_bids b where b.task_id = t.id) as bids
from public.tasks t
left join public.task_private p on p.task_id = t.id;

-- ห้องแชท: ห้องกลุ่มของกิจกรรม
create or replace view public.thread_view with (security_invoker = true) as
select
  th.id, th.task_id, th.listing_id, th.request_id, th.lost_found_id, th.title,
  th.last_message, th.last_at, th.created_at,
  (select array_agg(m.user_id order by m.user_id) from public.thread_members m where m.thread_id = th.id) as participant_ids,
  (select count(*)::int from public.messages msg
    join public.thread_members me on me.thread_id = msg.thread_id and me.user_id = auth.uid()
    where msg.thread_id = th.id and msg.at > me.last_read_at
      and (msg.sender_id is null or msg.sender_id <> auth.uid())) as unread,
  th.activity_id
from public.chat_threads th;

-- โปรไฟล์ที่แสดง: ชื่อผู้ใช้ (@username) — ต่อท้ายหลัง phone (migration 8980)
create or replace view public.user_summary_view with (security_invoker = true) as
select id, name, faculty, year, tone, rating, review_count, ant_jobs_done, verified, joined_at, bio, avatar,
  public.counterpart_phone(id) as phone, username
from public.profiles;
