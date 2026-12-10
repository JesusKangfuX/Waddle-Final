-- กระเป๋า Waddle (ฝั่งผู้จ่าย) + ถอนรายได้ ย้ายจาก mock เข้าฐานจริง
--
-- credit_entries = ทุกการเคลื่อนไหวของกระเป๋า (เติม +, จ่ายงาน −, คืนเงิน +) · ยอดคงเหลือ = ผลรวม amount
-- payouts        = ประวัติถอนรายได้ (ไรเดอร์/ฟรีแลนซ์ หรือร้านที่ฉันเป็น Host)
-- tasks.paid_with = จ่ายด้วยอะไร → งานที่จ่ายจากกระเป๋าแล้วถูกคืนเงิน จะคืนเข้ากระเป๋าให้อัตโนมัติ (trigger)
-- ทั้งหมดเป็น DEMO: ไม่มีเงินจริงเข้าออก

create table public.credit_entries (
  id text primary key default public.gen_id('cr'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  amount integer not null check (amount <> 0),
  bank text,
  task_id text references public.tasks(id) on delete set null,
  at timestamptz not null default now()
);
create index credit_entries_user on public.credit_entries (user_id, at desc);
alter table public.credit_entries enable row level security;
create policy own on public.credit_entries for select to authenticated using (user_id = auth.uid());
grant select on public.credit_entries to authenticated;

create table public.payouts (
  id text primary key default public.gen_id('po'),
  user_id uuid not null references public.profiles(id) on delete cascade,
  scope text not null check (scope in ('rider', 'shop')),
  amount integer not null check (amount > 0),
  bank text not null,
  store_id text references public.stores(id) on delete set null,
  at timestamptz not null default now()
);
create index payouts_user on public.payouts (user_id, at desc);
alter table public.payouts enable row level security;
create policy own on public.payouts for select to authenticated using (user_id = auth.uid());
grant select on public.payouts to authenticated;

alter table public.tasks add column if not exists paid_with text check (paid_with in ('credit', 'demo'));

/* ---------------- ยอดคงเหลือ ---------------- */
create or replace function public._credit_balance(p_user uuid)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from credit_entries where user_id = p_user;
$$;

/* ---------------- เติมเงิน (DEMO) ---------------- */
create or replace function public.top_up(p_actor uuid, p_amount integer, p_bank text)
returns integer language plpgsql security definer set search_path = public as $$
declare v_bank text := btrim(coalesce(p_bank, ''));
begin
  perform _require(p_actor);
  if p_amount is null or p_amount < 20 or p_amount > 5000 then raise exception 'เติมเงินได้ครั้งละ ฿20–5,000'; end if;
  if v_bank = '' or length(v_bank) > 40 then raise exception 'เลือกช่องทางเติมเงิน'; end if;
  perform pg_advisory_xact_lock(hashtext('credit:' || p_actor::text));
  insert into credit_entries (user_id, label, amount, bank)
  values (p_actor, 'เติมเงินผ่าน ' || v_bank || ' (DEMO)', p_amount, v_bank);
  return _credit_balance(p_actor);
end $$;

/* ---------------- ชำระงาน: กระเป๋า Waddle หรือจำลอง ---------------- */
drop function if exists public.pay_task(uuid, text);
create or replace function public.pay_task(p_actor uuid, p_task text, p_method text default 'demo')
returns void language plpgsql security definer set search_path = public as $$
declare t tasks; v_method text := coalesce(p_method, 'demo');
begin
  perform _require(p_actor);
  if v_method not in ('credit', 'demo') then raise exception 'ช่องทางชำระไม่ถูกต้อง'; end if;
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ชำระได้เฉพาะงานของคุณ'; end if;
  if t.status <> 'awaiting_payment' or t.ant_id is null then raise exception 'ชำระได้หลังมีคนรับงานแล้วเท่านั้น'; end if;
  if v_method = 'credit' then
    perform pg_advisory_xact_lock(hashtext('credit:' || p_actor::text));
    if _credit_balance(p_actor) < t.total then raise exception 'เงินในกระเป๋า Waddle ไม่พอ — เติมเงินที่หน้าแรก'; end if;
    insert into credit_entries (user_id, label, amount, task_id)
    values (p_actor, 'จ่าย “' || t.title || '” (DEMO)', -t.total, t.id);
  end if;
  update tasks set paid_with = v_method where id = t.id;
  perform _set_status(t.id, 'paid');
  perform _hold_funds(t.id);
  perform _system_message(t.thread_id,
    case when v_method = 'credit'
      then 'ผู้ฝากชำระ ฿' || t.total || ' จากกระเป๋า Waddle (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย'
      else 'ผู้ฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย' end);
  perform _notify(t.ant_id, 'ผู้ฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
  perform _notify(t.requester_id, 'ชำระเงิน (DEMO) แล้ว',
    t.title || ' — เงินพักกลางไว้จนคุณกด “ได้รับของแล้ว”', '/tasks/' || t.id);
end $$;

/* ---------------- คืนเงินเข้ากระเป๋า เมื่อเงินพักกลางของงานที่จ่ายจากกระเป๋าถูกคืน ---------------- */
create or replace function public._credit_refund_trg()
returns trigger language plpgsql security definer set search_path = public as $$
declare t tasks;
begin
  if new.kind = 'refund' and old.kind = 'hold' and new.amount > 0 then
    select * into t from tasks where id = new.task_id;
    if t.paid_with = 'credit' then
      insert into credit_entries (user_id, label, amount, task_id)
      values (t.requester_id, 'คืนเงิน “' || t.title || '” (DEMO)', new.amount, t.id);
    end if;
  end if;
  return new;
end $$;
create trigger wallet_refund_to_credit after update of kind on public.wallet_entries
  for each row execute function public._credit_refund_trg();

/* ---------------- ถอนรายได้ (DEMO) ---------------- */
-- เพดาน = รายได้ที่โอนเข้าแล้วทั้งหมด − ที่ถอนไปแล้วทั้งหมด (หน้าจอแยกยอดตาม scope ให้ละเอียดกว่า)
create or replace function public.withdraw_earnings(p_actor uuid, p_scope text, p_amount integer, p_bank text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_store text; v_bank text := btrim(coalesce(p_bank, '')); v_avail int; p payouts;
begin
  perform _require(p_actor);
  if p_scope not in ('rider', 'shop') then raise exception 'ประเภทการถอนไม่ถูกต้อง'; end if;
  if p_amount is null or p_amount < 20 then raise exception 'ถอนขั้นต่ำ ฿20'; end if;
  if v_bank = '' or length(v_bank) > 60 then raise exception 'เลือกบัญชีที่จะรับเงิน'; end if;
  if p_scope = 'shop' then
    select id into v_store from stores where owner_id = p_actor limit 1;
    if v_store is null then raise exception 'ถอนเงินร้านได้เฉพาะ Host (เจ้าของร้าน) — ผู้ช่วยให้เคลียร์เงินกับ Host เอง'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('payout:' || p_actor::text));
  select coalesce((select sum(amount) from wallet_entries where user_id = p_actor and kind = 'release'), 0)
       - coalesce((select sum(amount) from payouts where user_id = p_actor), 0)
    into v_avail;
  if p_amount > v_avail then raise exception 'ยอดที่ถอนได้ไม่พอ'; end if;
  insert into payouts (user_id, scope, amount, bank, store_id)
  values (p_actor, p_scope, p_amount, v_bank, v_store)
  returning * into p;
  perform _notify(p_actor, 'ถอนเงินแล้ว (DEMO)', '฿' || p_amount || ' เข้าบัญชี ' || v_bank, '/finance');
  return jsonb_build_object('id', p.id, 'scope', p.scope, 'amount', p.amount, 'at', p.at, 'bank', p.bank, 'storeId', p.store_id);
end $$;

revoke all on function public._credit_balance(uuid) from public, anon, authenticated;
revoke all on function public._credit_refund_trg() from public, anon, authenticated;
revoke all on function public.top_up(uuid, integer, text) from public, anon, authenticated;
revoke all on function public.pay_task(uuid, text, text) from public, anon, authenticated;
revoke all on function public.withdraw_earnings(uuid, text, integer, text) from public, anon, authenticated;
grant execute on function public.top_up(uuid, integer, text) to service_role;
grant execute on function public.pay_task(uuid, text, text) to service_role;
grant execute on function public.withdraw_earnings(uuid, text, integer, text) to service_role;

-- ข้อมูลเดโมให้ตรงกับ mock: ฟ้าเติมเงินครั้งแรก ฿250 (ถ้ายังไม่มี)
insert into public.credit_entries (id, user_id, label, amount, bank, at)
select 'cr-seed', '00000000-0000-4000-8000-000000000001', 'เติมเงินครั้งแรก (ตัวอย่าง)', 250, 'K PLUS', now() - interval '48 hours'
where exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-000000000001')
on conflict (id) do nothing;

alter publication supabase_realtime add table public.credit_entries, public.payouts, public.wallet_entries;
