-- ฟรีแลนซ์ขึ้นฐานจริง ขั้นที่ 6: รีวิวฟรีแลนซ์ (ชีต Freelance แถว 18)
-- รีวิวงานฟรีแลนซ์ (submit_review เดิม) → ขึ้นในหน้าบริการด้วย: ต่อหน้ารายการ gigs.reviews และคำนวณคะแนนบริการใหม่ (เหมือน submitReview ใน mock)

create or replace function public._gig_review_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare t tasks; v_gig text;
begin
  select * into t from tasks where id = new.task_id;
  if t.kind <> 'freelance' or new.from_id <> t.requester_id then return new; end if;
  v_gig := t.freelance->>'gigId';
  if v_gig is null then return new; end if;
  update gigs g set
    reviews = jsonb_build_array(jsonb_build_object('id', new.id, 'fromId', new.from_id, 'rating', new.rating, 'comment', new.comment, 'at', new.at))
              || coalesce(g.reviews, '[]'::jsonb),
    updated_at = now()
  where g.id = v_gig;
  update gigs g set rating = coalesce((select round(avg((r->>'rating')::numeric), 1) from jsonb_array_elements(g.reviews) r), g.rating)
  where g.id = v_gig;
  return new;
end $$;

create trigger reviews_gig_review after insert on public.reviews
  for each row execute function public._gig_review_after_insert();

revoke execute on function public._gig_review_after_insert() from public, anon, authenticated;
