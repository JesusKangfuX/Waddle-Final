-- แก้ข้อมูล/ข้อความที่ขัดกันเอง (ผลจากการลองใช้แบบผู้ใช้เรื่องมาก 10 ธ.ค.)
-- 1) ตะกร้าเก็บรูปจริงของเมนู (เดิมเก็บแค่ภาพวาด → ก๋วยเตี๋ยวน้ำตกขึ้นรูปชานม)
-- 2) เมนูอาหารที่ถูกจัดเป็นเครื่องดื่มเพราะมีคำว่า "น้ำ" (น้ำตก น้ำปลา น้ำมันหอย …) → หมวดที่ถูก (ตรงกับ seed-canteen.ts ที่แก้แล้ว)
-- 3) ข้อความระบบเรียกบทบาทให้ตรงกับหน้าจอ: "คนฝาก" กับ "คนรับงาน" (เดิมปน ผู้ฝาก / มด)
-- 4) ข้อมูลตัวอย่าง: กิจกรรมฟุตซอลที่ชื่อบอกวันพุธแต่วันจริงไม่ใช่ · ข้อความบนโปรไฟล์ฟ้าที่บอกว่ามีร้าน

/* ---------- 1) ตะกร้า ---------- */
CREATE OR REPLACE FUNCTION public.cart_add(p_actor uuid, p_store text, p_item text, p_options jsonb DEFAULT '[]'::jsonb, p_qty integer DEFAULT 1, p_note text DEFAULT ''::text, p_replace boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  c carts; s stores; cs stores; m menu_items; v_opts jsonb; v_split boolean; v_lines jsonb;
begin
  perform _require(p_actor);
  select * into s from stores where id = p_store;
  if not found then raise exception 'ไม่พบร้านนี้'; end if;
  select * into m from menu_items where id = p_item and store_id = s.id;
  if not found then raise exception 'ไม่พบเมนูนี้'; end if;
  if not s.is_open and not s.preorder then raise exception 'ร้านปิดอยู่ตอนนี้'; end if;
  if m.sold_out or m.stock = 0 then raise exception '% หมดแล้ว', m.name; end if;
  if p_qty is null or p_qty not between 1 and 99 then raise exception 'จำนวนต้องอยู่ระหว่าง 1–99'; end if;
  if m.stock is not null and p_qty > m.stock then raise exception '% เหลือ % ชิ้น', m.name, m.stock; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'หมายเหตุยาวเกิน 200 ตัวอักษร'; end if;
  v_opts := _resolve_options(m, p_options);
  c := _cart_for_update(p_actor);
  select * into cs from stores where id = c.store_id;
  v_split := jsonb_array_length(c.lines) > 0 and cs.id is not null and _store_group(cs) <> _store_group(s);
  if v_split and not coalesce(p_replace, false) then return jsonb_build_object('replacedStore', false, 'split', true); end if;
  v_lines := case when v_split or jsonb_array_length(c.lines) = 0 then '[]'::jsonb else c.lines end;
  if jsonb_array_length(v_lines) >= 30 then raise exception 'ตะกร้าเต็มแล้ว (สูงสุด 30 รายการ)'; end if;
  v_lines := v_lines || jsonb_build_array(jsonb_build_object(
    'lineId', gen_id('cl'), 'itemId', m.id, 'storeId', s.id, 'storeName', s.name, 'name', m.name, 'art', m.art, 'photo', m.photo,
    'basePrice', m.price, 'options', v_opts, 'qty', p_qty, 'note', trim(coalesce(p_note, ''))));
  update carts set
    store_id = case when v_split or jsonb_array_length(c.lines) = 0 then s.id else store_id end,
    lines = v_lines,
    round_id = case when v_split then null else round_id end
  where user_id = p_actor;
  return jsonb_build_object('replacedStore', v_split, 'split', false);
end $function$;

/* ---------- 2) หมวดภาพของเมนู ---------- */
update public.menu_items m set art = v.art
from (values
  ('mh-actual-s14-19-other','rice'),
  ('mh-actual-s14-2-m1','rice'),
  ('mh-actual-s14-2-m2','rice'),
  ('mh-actual-s14-2-m3','rice'),
  ('mh-actual-s14-2-m4','rice'),
  ('mh-actual-s14-2-m5','rice'),
  ('mh-actual-s14-2-m6','rice'),
  ('mh-actual-s14-2-m7','rice'),
  ('mh-actual-s14-2-m8','rice'),
  ('mh-actual-s14-2-m9','rice'),
  ('mh-actual-s14-2-other','rice'),
  ('mh-female-dorm-01-m1','noodle'),
  ('mh-female-dorm-01-m2','noodle'),
  ('mh-female-dorm-01-m3','noodle'),
  ('mh-female-dorm-01-m4','noodle'),
  ('mh-female-dorm-01-m5','noodle'),
  ('mh-female-dorm-01-m6','noodle'),
  ('mh-female-dorm-01-m7','noodle'),
  ('mh-female-dorm-01-m8','noodle'),
  ('mh-female-dorm-01-m9','noodle'),
  ('mh-female-dorm-01-m10','noodle'),
  ('mh-female-dorm-01-m11','noodle'),
  ('mh-female-dorm-01-m12','noodle'),
  ('mh-female-dorm-01-m13','rice'),
  ('mh-female-dorm-01-m14','rice'),
  ('mh-female-dorm-01-m15','rice'),
  ('mh-female-dorm-01-m16','noodle'),
  ('mh-female-dorm-01-m17','noodle'),
  ('mh-female-dorm-01-m18','rice'),
  ('mh-female-dorm-01-m19','rice'),
  ('mh-female-dorm-01-m20','rice'),
  ('mh-female-dorm-01-m21','noodle'),
  ('mh-female-dorm-01-m22','rice'),
  ('mh-female-dorm-01-m23','rice'),
  ('mh-female-dorm-01-m24','rice'),
  ('mh-female-dorm-01-m25','noodle'),
  ('mh-female-dorm-01-m26','rice'),
  ('mh-female-dorm-01-m27','rice'),
  ('mh-female-dorm-01-m28','rice'),
  ('mh-female-dorm-01-m29','noodle'),
  ('mh-female-dorm-01-m30','noodle'),
  ('mh-female-dorm-01-m31','rice'),
  ('mh-female-dorm-01-m32','noodle'),
  ('mh-female-dorm-01-m33','noodle'),
  ('mh-female-dorm-01-m34','noodle'),
  ('mh-female-dorm-01-m35','rice'),
  ('mh-female-dorm-01-m36','rice'),
  ('mh-female-dorm-01-m37','noodle'),
  ('mh-female-dorm-01-other','noodle'),
  ('mh-female-dorm-02-m1','rice'),
  ('mh-female-dorm-02-m2','rice'),
  ('mh-female-dorm-02-m3','rice'),
  ('mh-female-dorm-02-m4','rice'),
  ('mh-female-dorm-02-m5','rice'),
  ('mh-female-dorm-02-m6','rice'),
  ('mh-female-dorm-02-m7','rice'),
  ('mh-female-dorm-02-m8','noodle'),
  ('mh-female-dorm-02-m9','noodle'),
  ('mh-female-dorm-02-m10','noodle'),
  ('mh-female-dorm-02-m11','noodle'),
  ('mh-female-dorm-02-m12','rice'),
  ('mh-female-dorm-02-m13','rice'),
  ('mh-female-dorm-02-m14','rice'),
  ('mh-female-dorm-02-m15','rice'),
  ('mh-female-dorm-02-m16','rice'),
  ('mh-female-dorm-02-m17','noodle'),
  ('mh-female-dorm-02-m18','noodle'),
  ('mh-female-dorm-02-m19','noodle'),
  ('mh-female-dorm-02-m20','rice'),
  ('mh-female-dorm-02-m21','rice'),
  ('mh-female-dorm-02-m22','rice'),
  ('mh-female-dorm-02-other','rice'),
  ('mh-female-dorm-04-m1','noodle'),
  ('mh-female-dorm-04-m2','rice'),
  ('mh-female-dorm-04-m3','noodle'),
  ('mh-female-dorm-04-m4','noodle'),
  ('mh-female-dorm-04-m5','noodle'),
  ('mh-female-dorm-04-m6','noodle'),
  ('mh-female-dorm-04-m7','noodle'),
  ('mh-female-dorm-04-m8','rice'),
  ('mh-female-dorm-04-m9','rice'),
  ('mh-female-dorm-04-m10','noodle'),
  ('mh-female-dorm-04-m11','noodle'),
  ('mh-female-dorm-04-m12','noodle'),
  ('mh-female-dorm-04-m13','rice'),
  ('mh-female-dorm-04-m14','rice'),
  ('mh-female-dorm-04-m15','rice'),
  ('mh-female-dorm-04-m16','noodle'),
  ('mh-female-dorm-04-m17','noodle'),
  ('mh-female-dorm-04-m18','rice'),
  ('mh-female-dorm-04-other','noodle'),
  ('mh-female-dorm-05-m1','rice'),
  ('mh-female-dorm-05-m2','snack'),
  ('mh-female-dorm-05-m3','snack'),
  ('mh-female-dorm-05-m4','snack'),
  ('mh-female-dorm-05-m5','rice'),
  ('mh-female-dorm-05-m6','rice'),
  ('mh-female-dorm-05-m7','rice'),
  ('mh-female-dorm-05-m8','rice'),
  ('mh-female-dorm-05-m9','rice'),
  ('mh-female-dorm-05-m10','rice'),
  ('mh-female-dorm-05-m11','noodle'),
  ('mh-female-dorm-05-m12','snack'),
  ('mh-female-dorm-05-other','rice'),
  ('mh-female-dorm-07-m1','rice'),
  ('mh-female-dorm-07-m2','rice'),
  ('mh-female-dorm-07-m3','rice'),
  ('mh-female-dorm-07-m4','rice'),
  ('mh-female-dorm-07-m5','rice'),
  ('mh-female-dorm-07-m6','rice'),
  ('mh-female-dorm-07-m7','rice'),
  ('mh-female-dorm-07-m8','rice'),
  ('mh-female-dorm-07-m9','rice'),
  ('mh-female-dorm-07-m10','rice'),
  ('mh-female-dorm-07-m11','rice'),
  ('mh-female-dorm-07-m12','rice'),
  ('mh-female-dorm-07-m13','rice'),
  ('mh-female-dorm-07-m14','rice'),
  ('mh-female-dorm-07-m15','rice'),
  ('mh-female-dorm-07-m16','rice'),
  ('mh-female-dorm-07-m17','rice'),
  ('mh-female-dorm-07-m18','rice'),
  ('mh-female-dorm-07-m19','rice'),
  ('mh-female-dorm-07-m20','rice'),
  ('mh-female-dorm-07-m21','rice'),
  ('mh-female-dorm-07-m22','rice'),
  ('mh-female-dorm-07-m23','rice'),
  ('mh-female-dorm-07-m24','rice'),
  ('mh-female-dorm-07-m25','rice'),
  ('mh-female-dorm-07-m26','rice'),
  ('mh-female-dorm-07-m27','rice'),
  ('mh-female-dorm-07-other','rice'),
  ('mh-kfc-14-m1','rice'),
  ('mh-kfc-14-m2','rice'),
  ('mh-kfc-14-m3','rice'),
  ('mh-kfc-14-m4','rice'),
  ('mh-kfc-14-m5','noodle'),
  ('mh-kfc-14-m6','noodle'),
  ('mh-kfc-14-m7','rice'),
  ('mh-kfc-14-other','rice'),
  ('mh-kfc-17-m1','rice'),
  ('mh-kfc-17-m2','rice'),
  ('mh-kfc-17-m3','rice'),
  ('mh-kfc-17-m4','snack'),
  ('mh-kfc-17-m5','rice'),
  ('mh-kfc-17-m6','rice'),
  ('mh-kfc-17-m7','rice'),
  ('mh-kfc-17-m8','rice'),
  ('mh-kfc-17-m9','snack'),
  ('mh-kfc-17-m10','snack'),
  ('mh-kfc-17-m11','rice'),
  ('mh-kfc-17-m12','rice'),
  ('mh-kfc-17-m13','rice'),
  ('mh-kfc-17-m14','rice'),
  ('mh-kfc-17-m15','rice'),
  ('mh-kfc-17-m16','rice'),
  ('mh-kfc-17-m17','snack'),
  ('mh-kfc-17-m18','rice'),
  ('mh-kfc-17-m19','rice'),
  ('mh-kfc-17-m20','rice'),
  ('mh-kfc-17-other','rice'),
  ('mh-kfc-18-m1','snack'),
  ('mh-kfc-18-m2','rice'),
  ('mh-kfc-18-m3','dessert'),
  ('mh-kfc-18-m4','rice'),
  ('mh-kfc-18-m5','dessert'),
  ('mh-kfc-18-m6','snack'),
  ('mh-kfc-18-m7','rice'),
  ('mh-kfc-18-m8','rice'),
  ('mh-kfc-18-other','rice'),
  ('mh-kfc-19-m2','snack'),
  ('mh-kfc-19-m3','snack'),
  ('mh-kfc-19-other','snack'),
  ('mh-kfc-20-m1','snack'),
  ('mh-kfc-20-m2','rice'),
  ('mh-kfc-20-m3','rice'),
  ('mh-kfc-20-m4','noodle'),
  ('mh-kfc-20-m5','rice'),
  ('mh-kfc-20-m6','rice'),
  ('mh-kfc-20-m7','snack'),
  ('mh-kfc-20-m8','snack'),
  ('mh-kfc-20-m9','snack'),
  ('mh-kfc-20-m10','rice'),
  ('mh-kfc-20-m11','rice'),
  ('mh-kfc-20-m12','rice'),
  ('mh-kfc-20-m13','rice'),
  ('mh-kfc-20-m14','rice'),
  ('mh-kfc-20-m15','rice'),
  ('mh-kfc-20-m16','rice'),
  ('mh-kfc-20-m17','rice'),
  ('mh-kfc-20-other','rice'),
  ('mh-kfc-22-m1','dessert'),
  ('mh-kfc-22-m13','dessert'),
  ('mh-kfc-22-m21','dessert'),
  ('mh-kfc-22-m22','dessert'),
  ('mh-kfc-22-m29','dessert'),
  ('mh-male-dorm-03-m1','rice'),
  ('mh-male-dorm-03-m2','rice'),
  ('mh-male-dorm-03-m3','snack'),
  ('mh-male-dorm-03-m4','snack'),
  ('mh-male-dorm-03-m5','rice'),
  ('mh-male-dorm-03-m6','rice'),
  ('mh-male-dorm-03-m7','rice'),
  ('mh-male-dorm-03-m8','noodle'),
  ('mh-male-dorm-03-m9','noodle'),
  ('mh-male-dorm-03-m10','rice'),
  ('mh-male-dorm-03-m11','rice'),
  ('mh-male-dorm-03-m12','rice'),
  ('mh-male-dorm-03-m13','rice'),
  ('mh-male-dorm-03-m14','rice'),
  ('mh-male-dorm-03-m15','rice'),
  ('mh-male-dorm-03-m16','rice'),
  ('mh-male-dorm-03-other','rice'),
  ('mh-xlsx-s5-11-other','rice'),
  ('mh-xlsx-s5-pamam-m1','rice'),
  ('mh-xlsx-s5-pamam-m2','rice'),
  ('mh-xlsx-s5-pamam-m3','rice'),
  ('mh-xlsx-s5-pamam-m4','rice'),
  ('mh-xlsx-s5-pamam-m5','rice'),
  ('mh-xlsx-s5-pamam-m6','rice'),
  ('mh-xlsx-s5-pamam-m7','rice'),
  ('mh-xlsx-s5-pamam-m8','noodle'),
  ('mh-xlsx-s5-pamam-m9','rice'),
  ('mh-xlsx-s5-pamam-m10','noodle'),
  ('mh-xlsx-s5-pamam-m11','noodle'),
  ('mh-xlsx-s5-pamam-m12','rice'),
  ('mh-xlsx-s5-pamam-m13','rice'),
  ('mh-xlsx-s5-pamam-m14','noodle'),
  ('mh-xlsx-s5-pamam-m15','rice'),
  ('mh-xlsx-s5-pamam-m16','rice'),
  ('mh-xlsx-s5-pamam-m17','noodle'),
  ('mh-xlsx-s5-pamam-m18','rice'),
  ('mh-xlsx-s5-pamam-m19','rice'),
  ('mh-xlsx-s5-pamam-m20','rice'),
  ('mh-xlsx-s5-pamam-m21','noodle'),
  ('mh-xlsx-s5-pamam-m22','rice'),
  ('mh-xlsx-s5-pamam-m23','rice'),
  ('mh-xlsx-s5-pamam-m24','rice'),
  ('mh-xlsx-s5-pamam-m25','rice'),
  ('mh-xlsx-s5-pamam-m26','rice'),
  ('mh-xlsx-s5-pamam-m27','rice'),
  ('mh-xlsx-s5-pamam-m28','rice'),
  ('mh-xlsx-s5-pamam-m29','rice'),
  ('mh-xlsx-s5-pamam-m30','rice'),
  ('mh-xlsx-s5-pamam-m31','rice'),
  ('mh-xlsx-s5-pamam-m32','rice'),
  ('mh-xlsx-s5-pamam-m33','rice'),
  ('mh-xlsx-s5-pamam-m34','rice'),
  ('mh-xlsx-s5-pamam-m35','rice'),
  ('mh-xlsx-s5-pamam-m36','rice'),
  ('mh-xlsx-s5-pamam-m37','rice'),
  ('mh-xlsx-s5-pamam-m38','rice'),
  ('mh-xlsx-s5-pamam-m39','rice'),
  ('mh-xlsx-s5-pamam-m40','rice'),
  ('mh-xlsx-s5-pamam-m41','rice'),
  ('mh-xlsx-s5-pamam-m42','noodle'),
  ('mh-xlsx-s5-pamam-m43','rice'),
  ('mh-xlsx-s5-pamam-other','rice'),
  ('mh-kfc-real-1-other','rice'),
  ('mh-kfc-real-2-other','rice'),
  ('mh-kfc-real-3-other','rice'),
  ('mh-kfc-real-4-other','rice'),
  ('mh-actual-n19-24-b1','rice'),
  ('mh-actual-n19-24-b2','rice'),
  ('mh-actual-n19-24-b3','rice'),
  ('mh-actual-n19-24-b4','rice'),
  ('mh-actual-n19-24-b5','rice'),
  ('mh-actual-n19-24-b6','rice'),
  ('mh-actual-n19-24-b7','rice'),
  ('mh-actual-n19-24-b8','rice'),
  ('mh-actual-n19-24-b9','rice'),
  ('mh-actual-n19-24-b10','rice'),
  ('mh-actual-n19-24-b11','rice'),
  ('mh-actual-n19-24-b12','rice'),
  ('mh-actual-n19-24-b13','rice'),
  ('mh-actual-n19-24-b14','rice'),
  ('mh-actual-n19-24-b15','rice'),
  ('mh-actual-n19-24-b16','rice'),
  ('mh-actual-n19-24-b17','rice'),
  ('mh-actual-n19-24-b18','rice'),
  ('mh-actual-n19-24-b19','rice'),
  ('mh-actual-n19-24-b20','rice'),
  ('mh-actual-n19-24-b21','rice'),
  ('mh-actual-n19-24-b22','rice'),
  ('mh-actual-n19-24-b23','rice'),
  ('mh-actual-n19-24-b24','rice'),
  ('mh-actual-n19-24-b25','rice'),
  ('mh-actual-n19-24-other','rice')
) as v(id, art)
where m.id = v.id and m.art = 'drink' and v.art <> 'drink';

/* ---------- 3) คำเรียกบทบาทในข้อความระบบ ---------- */
CREATE OR REPLACE FUNCTION public._user_name(p_user uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select name from profiles where id = p_user), 'คนรับงาน')
$function$;
CREATE OR REPLACE FUNCTION public.pay_task(p_actor uuid, p_task text, p_method text DEFAULT 'demo'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      then 'คนฝากชำระ ฿' || t.total || ' จากกระเป๋า Waddle (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย'
      else 'คนฝากชำระ ฿' || t.total || ' (DEMO) แล้ว · เงินพักกลางไว้ เริ่มงานได้เลย' end);
  perform _notify(t.ant_id, 'คนฝากจ่ายเงินแล้ว', '"' || t.title || '" เริ่มงานได้เลย', '/ant/jobs/' || t.id);
  perform _notify(t.requester_id, 'ชำระเงิน (DEMO) แล้ว',
    t.title || ' — เงินพักกลางไว้จนคุณกด “ได้รับของแล้ว”', '/tasks/' || t.id);
end $function$;
CREATE OR REPLACE FUNCTION public.demo_runner_withdraw(p_actor uuid, p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'จำลองได้เฉพาะงานของคุณ';
  end if;
  if t.ant_id is null or t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ยังไม่มีคนรับงานนี้ หรือส่งของไปแล้ว';
  end if;
  perform _runner_left(t.id, 'ant', 'emergency', 'จำลองเหตุฉุกเฉิน');
end $function$;
CREATE OR REPLACE FUNCTION public._runner_left(p_task text, p_by text, p_reason text, p_note text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t tasks;
  v_ant uuid;
  v_was_paid boolean;
  v_urgency text;
begin
  select * into t from tasks where id = p_task;
  v_ant := t.ant_id;
  v_was_paid := t.status in ('paid', 'in_progress');
  insert into runner_changes (task_id, ant_id, by, reason, note)
  values (t.id, v_ant, p_by, p_reason, nullif(trim(coalesce(p_note, '')), ''));
  if v_was_paid then perform _refund_holds(t.id); end if;
  perform _system_message(t.thread_id, case when p_by = 'ant'
    then _user_name(v_ant) || ' ถอนตัวจากงานนี้ · งานกลับขึ้นบอร์ดให้คนอื่นรับต่อแล้ว'
    else 'คนฝากขอเปลี่ยนคนรับงาน · ห้องแชทนี้ปิดแล้ว' end);

  if t.request_id is not null then
    -- งานจากประกาศขอยืม: ปิดงานนี้ แล้วเปิดประกาศกลับขึ้นบอร์ดรับข้อเสนอใหม่
    update tasks set status = 'cancelled', updated_at = now(),
      closed_reason = case when p_by = 'ant' then 'คนรับงานถอนตัว — คำขอกลับขึ้นบอร์ดแล้ว'
                           else 'เปลี่ยนคนรับงาน — คำขอกลับขึ้นบอร์ดแล้ว' end
    where id = t.id;
    perform _event(t.id, 'cancelled');
    select urgency into v_urgency from service_requests where id = t.request_id;
    update service_requests set status = 'open', accepted_offer_id = null, task_id = null,
      opened_at = now(), expires_at = now() + make_interval(mins => _urgency_minutes(v_urgency))
    where id = t.request_id;
    update offers set status = 'withdrawn' where id = t.offer_id;
  else
    update tasks set ant_id = null, thread_id = null, round_id = null, status = 'open', updated_at = now(),
      expires_at = now() + make_interval(mins => _wait_minutes(t.kind))
    where id = t.id;
    perform _event(t.id, 'open');
  end if;

  perform _notify(t.requester_id,
    case when p_by = 'ant' then 'คนรับงานถอนตัว งานกลับขึ้นบอร์ดแล้ว' else 'เปลี่ยนคนรับงานแล้ว' end,
    '"' || t.title || '" รอคนใหม่รับงาน' || case when v_was_paid then ' · คืนเงินแล้ว จ่ายใหม่เมื่อมีคนรับ' else '' end,
    case when t.request_id is not null then '/request/' || t.request_id else '/tasks/' || t.id end);
  if p_by = 'requester' then
    perform _notify(v_ant, 'คนฝากเปลี่ยนคนรับงาน', '"' || t.title || '" ไม่ต้องทำต่อแล้ว', '/ant/jobs');
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public.replace_runner(p_actor uuid, p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'เปลี่ยนคนรับงานได้เฉพาะงานของคุณ'; end if;
  if t.ant_id is null or t.status not in ('awaiting_payment','paid') then
    raise exception 'เปลี่ยนคนรับงานได้ก่อนเริ่มงานเท่านั้น';
  end if;
  perform _runner_left(t.id, 'requester', 'replaced', null);
end $function$;
CREATE OR REPLACE FUNCTION public.resolve_dispute(p_actor uuid, p_task text, p_resolution text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks;
begin
  perform _require(p_actor, 'admin');
  t := _lock_task(p_task);
  if p_resolution not in ('refund_user','release_ant') then raise exception 'ผลการตัดสินไม่ถูกต้อง'; end if;
  if t.status <> 'disputed' or not exists (select 1 from disputes where task_id = t.id and resolution is null) then
    raise exception 'งานนี้ไม่มีข้อพิพาทที่รอตัดสิน';
  end if;
  update disputes set resolution = p_resolution, resolved_at = now(), resolved_by = p_actor where task_id = t.id;
  if p_resolution = 'release_ant' then
    perform _release_funds(t.id);
  else
    update tasks set status = 'cancelled', updated_at = now(), closed_reason = 'แอดมินตัดสินคืนเงินคนฝาก (DEMO)' where id = t.id;
    perform _event(t.id, 'cancelled');
    perform _refund_holds(t.id);
  end if;
  perform _system_message(t.thread_id, case when p_resolution = 'release_ant'
    then 'แอดมินตัดสิน: โอนเงินให้คนรับงาน (DEMO)' else 'แอดมินตัดสิน: คืนเงินคนฝาก (DEMO)' end);
end $function$;
CREATE OR REPLACE FUNCTION public.open_dispute(p_actor uuid, p_task text, p_reason text, p_detail text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_admin uuid;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if p_actor <> t.requester_id and p_actor is distinct from t.ant_id then
    raise exception 'เปิดข้อพิพาทได้เฉพาะคนในงานนี้';
  end if;
  if t.status not in ('paid','in_progress','delivered') then
    raise exception 'เปิดข้อพิพาทได้หลังจ่ายเงินและก่อนโอนเงินให้คนรับงาน';
  end if;
  if p_reason is null or p_reason not in ('not_received','wrong_item','damaged','behavior','other') then
    raise exception 'เลือกเหตุผล';
  end if;
  if char_length(coalesce(p_detail, '')) > 1000 then raise exception 'รายละเอียดยาวเกิน 1,000 ตัวอักษร'; end if;
  insert into disputes (task_id, reason, detail, opened_by)
  values (t.id, p_reason, trim(coalesce(p_detail, '')), p_actor)
  on conflict (task_id) do update set reason = excluded.reason, detail = excluded.detail,
    opened_by = excluded.opened_by, opened_at = now(), resolution = null, resolved_at = null, resolved_by = null;
  perform _set_status(t.id, 'disputed');
  perform _system_message(t.thread_id, 'เปิดข้อพิพาทแล้ว แอดมินจะตรวจสอบ เงินยังพักกลาง');
  for v_admin in select id from profiles where is_admin loop
    perform _notify(v_admin, 'มีข้อพิพาทใหม่', t.title, '/admin/disputes/' || t.id, 'system');
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.start_job(p_actor uuid, p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ไม่ใช่งานของคุณ'; end if;
  if t.status = 'awaiting_payment' then raise exception 'รอคนฝากชำระเงินก่อน แล้วค่อยเริ่มงาน'; end if;
  if t.status <> 'paid' then return; end if;
  perform _set_status(t.id, 'in_progress');
  perform _system_message(t.thread_id, 'คนรับงานเริ่มทำงานแล้ว');
  perform _notify(t.requester_id, 'คนรับงานเริ่มงานแล้ว', t.title, '/tasks/' || t.id);
end $function$;
CREATE OR REPLACE FUNCTION public.withdraw_job(p_actor uuid, p_task text, p_reason text, p_note text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.ant_id is distinct from p_actor then raise exception 'ถอนตัวได้เฉพาะงานที่คุณรับไว้'; end if;
  if t.status not in ('awaiting_payment','paid','in_progress') then
    raise exception 'ส่งของไปแล้ว ถอนตัวไม่ได้ — ใช้ SOS หรือแชทกับคนฝาก';
  end if;
  if p_reason is null or p_reason not in ('emergency','busy','requester_asked','unsafe','other') then
    raise exception 'เลือกเหตุผลที่ถอนตัว';
  end if;
  if char_length(coalesce(p_note, '')) > 300 then raise exception 'หมายเหตุยาวเกิน 300 ตัวอักษร'; end if;
  if p_reason in ('emergency','unsafe') then
    insert into reports (reporter_id, target_type, target_id, reason, detail)
    values (p_actor, 'task', t.id, 'unsafe',
      'คนรับงานถอนตัวกลางงาน: ' || case when p_reason = 'emergency' then 'เหตุฉุกเฉิน' else 'รู้สึกไม่ปลอดภัย' end
      || coalesce(' — ' || nullif(trim(p_note), ''), ''));
  end if;
  perform _runner_left(t.id, 'ant', p_reason, p_note);
end $function$;
CREATE OR REPLACE FUNCTION public.create_request(p_actor uuid, p_category text, p_title text, p_detail text, p_place jsonb, p_urgency text, p_budget integer DEFAULT NULL::integer)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_title text := trim(coalesce(p_title, ''));
  v_detail text := trim(coalesce(p_detail, ''));
  v_point text := nullif(p_place->>'pointId', '');
  v_id text;
begin
  perform _require(p_actor, 'request');
  -- เสนอราคาใช้กับ "ขอยืมของ" เท่านั้น งานอื่นผู้ฝากตั้งค่าจ้างเอง ใครว่างก็กดรับ (create_task kind custom)
  if p_category is distinct from 'borrow' then
    raise exception 'ประกาศแบบเสนอราคาใช้กับการขอยืมของเท่านั้น งานอื่นตั้งค่าจ้างแล้วโพสต์ให้ใครก็รับได้';
  end if;
  if char_length(v_title) < 4 then raise exception 'เขียนหัวข้อให้ชัดขึ้นอีกนิด (อย่างน้อย 4 ตัวอักษร)'; end if;
  if char_length(v_title) > 80 then raise exception 'หัวข้อยาวเกิน 80 ตัวอักษร'; end if;
  if char_length(v_detail) > 400 then raise exception 'รายละเอียดยาวเกิน 400 ตัวอักษร'; end if;
  if p_urgency is null or p_urgency not in ('30m','today','week') then raise exception 'เลือกความด่วน'; end if;
  if p_budget is not null and p_budget not between 5 and 500 then raise exception 'งบต้องอยู่ระหว่าง ฿5–500'; end if;
  if coalesce(trim(p_place->>'label'), '') = '' then raise exception 'ระบุสถานที่'; end if;
  if v_point is not null and not exists (select 1 from pickup_points where id = v_point) then
    raise exception 'ไม่พบจุดนัดรับที่เลือก';
  end if;

  insert into service_requests (requester_id, category, title, detail, place_label, place_point_id, urgency,
                                opened_at, expires_at, budget, status)
  values (p_actor, p_category, v_title, v_detail, trim(p_place->>'label'), v_point, p_urgency,
          now(), now() + make_interval(mins => _urgency_minutes(p_urgency)), p_budget, 'open')
  returning id into v_id;
  perform _notify(p_actor, 'โพสต์คำขอแล้ว',
    '"' || v_title || '" ผ่านการคัดกรองอัตโนมัติ ขึ้นบอร์ดแล้ว รอข้อเสนอจากคนรับงาน', '/request/' || v_id);
  return v_id;
end $function$;
CREATE OR REPLACE FUNCTION public.cancel_request(p_actor uuid, p_request text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r service_requests; o record;
begin
  perform _require(p_actor);
  r := _lock_request(p_request);
  if r.requester_id <> p_actor then raise exception 'ลบได้เฉพาะคำขอของคุณ'; end if;
  if r.status not in ('open','expired') then raise exception 'ลบได้เฉพาะคำขอที่ยังไม่ได้เลือกข้อเสนอ'; end if;
  update service_requests set status = 'removed' where id = r.id;
  for o in select id, thread_id from offers where request_id = r.id and status = 'active' loop
    update offers set status = 'closed' where id = o.id;
    perform _push_message(o.thread_id, null, 'คนฝากลบคำขอนี้แล้ว ข้อเสนอปิดอัตโนมัติ');
  end loop;
end $function$;
CREATE OR REPLACE FUNCTION public.accept_offer(p_actor uuid, p_offer text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o offers; r service_requests; v_task text; x record;
begin
  perform _require(p_actor, 'request');
  o := _lock_offer(p_offer);
  r := _lock_request(o.request_id);
  if r.requester_id <> p_actor then raise exception 'ยอมรับได้เฉพาะคำขอของคุณ'; end if;
  if o.status <> 'active' or r.status <> 'open' then raise exception 'ข้อเสนอนี้ใช้ไม่ได้แล้ว'; end if;

  insert into tasks (kind, title, status, requester_id, ant_id, pickup_label, pickup_point_id,
                     dropoff_label, dropoff_point_id, fee, note, eta_min, thread_id, request_id, offer_id)
  values ('custom', r.title, 'awaiting_payment', r.requester_id, o.ant_id, r.place_label, r.place_point_id,
          r.place_label, r.place_point_id, o.price, nullif(r.detail, ''), o.eta_min, o.thread_id, r.id, o.id)
  returning id into v_task;
  insert into task_items (task_id, position, name, qty, price, detail)
  values (v_task, 1, r.title, 1, 0, _request_category_name(r.category));
  insert into task_private (task_id, contact_phone)
  values (v_task, coalesce((select phone from accounts where user_id = r.requester_id), ''));
  insert into task_events (task_id, status, at) values (v_task, 'open', r.created_at);
  perform _event(v_task, 'awaiting_payment');

  update offers set status = 'accepted' where id = o.id;
  update service_requests set status = 'matched', accepted_offer_id = o.id, task_id = v_task where id = r.id;
  update chat_threads set task_id = v_task where id = o.thread_id;
  for x in select id, thread_id from offers where request_id = r.id and id <> o.id and status = 'active' loop
    update offers set status = 'closed' where id = x.id;
    perform _push_message(x.thread_id, null, 'คนฝากเลือกข้อเสนออื่นแล้ว ข้อเสนอนี้ปิดอัตโนมัติ ขอบคุณที่เสนอราคา');
  end loop;
  perform _push_message(o.thread_id, null,
    'ยอมรับข้อเสนอ ฿' || o.price || ' แล้ว · คนฝากชำระ (DEMO) แล้วคนรับงานจึงเริ่มงาน เงินพักกลางจนคนฝากกด “ได้รับของแล้ว”');

  perform _notify(r.requester_id, 'เลือกข้อเสนอแล้ว',
    _user_name(o.ant_id) || ' · ฿' || o.price || ' — ชำระ (DEMO) เพื่อเริ่มงาน', '/checkout?task=' || v_task);
  perform _notify(o.ant_id, 'ข้อเสนอได้รับการยอมรับ',
    '"' || r.title || '" · ฿' || o.price || ' — รอคนฝากชำระเงิน', '/ant/jobs/' || v_task);
  return v_task;
end $function$;
CREATE OR REPLACE FUNCTION public.decline_offer(p_actor uuid, p_offer text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o offers;
begin
  perform _require(p_actor);
  o := _lock_offer(p_offer);
  if not exists (select 1 from service_requests where id = o.request_id and requester_id = p_actor) then raise exception 'ปฏิเสธได้เฉพาะข้อเสนอในคำขอของคุณ'; end if;
  if o.status <> 'active' then return; end if;
  update offers set status = 'declined' where id = o.id;
  perform _push_message(o.thread_id, null, 'คนฝากปฏิเสธข้อเสนอนี้');
end $function$;
CREATE OR REPLACE FUNCTION public.open_thread(p_actor uuid, p_user uuid, p_title text, p_listing_id text DEFAULT NULL::text, p_lost_found_id text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_thread text; v_title text := left(trim(coalesce(p_title, '')), 80);
begin
  perform _require(p_actor);
  if p_user is null or not exists (select 1 from profiles where id = p_user) then raise exception 'ไม่พบผู้ใช้นี้'; end if;
  if p_user = p_actor then raise exception 'คุยกับตัวเองไม่ได้'; end if;
  if is_blocked_between(p_actor, p_user) then raise exception 'คุยกับผู้ใช้นี้ไม่ได้'; end if;
  if v_title = '' then raise exception 'ไม่พบหัวข้อแชท'; end if;
  if p_listing_id is not null and not exists (select 1 from listings where id = p_listing_id) then
    raise exception 'ไม่พบสินค้านี้';
  end if;
  if p_lost_found_id is not null and not exists (select 1 from lost_found where id = p_lost_found_id) then
    raise exception 'ไม่พบประกาศนี้';
  end if;

  select th.id into v_thread from chat_threads th
  where case
          when p_listing_id is not null then th.listing_id = p_listing_id
          when p_lost_found_id is not null then th.lost_found_id = p_lost_found_id
          else th.title = v_title and th.listing_id is null and th.lost_found_id is null
               and th.task_id is null and th.request_id is null end
    and exists (select 1 from thread_members m where m.thread_id = th.id and m.user_id = p_actor)
    and exists (select 1 from thread_members m where m.thread_id = th.id and m.user_id = p_user)
  order by th.created_at limit 1;
  if v_thread is not null then return v_thread; end if;

  insert into chat_threads (listing_id, lost_found_id, title) values (p_listing_id, p_lost_found_id, v_title)
  returning id into v_thread;
  insert into thread_members (thread_id, user_id) values (v_thread, p_actor), (v_thread, p_user);
  insert into messages (thread_id, sender_id, text) values (v_thread, null,
    case when p_lost_found_id is not null
      then 'ห้ามโอนเงินหรือส่งของมีค่าผ่านคนรับงาน นัดคืนที่จุดนัดรับเท่านั้น'
      else 'นัดรับที่จุดนัดรับ · ห้ามซื้อขายสินค้าต้องห้าม' end);
  update chat_threads set last_message = 'เริ่มคุยกันได้เลย', last_at = clock_timestamp() where id = v_thread;
  update thread_members set last_read_at = clock_timestamp() where thread_id = v_thread and user_id = p_actor;
  return v_thread;
end $function$;
CREATE OR REPLACE FUNCTION public._pick_sim_ant(p_task text)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_pool uuid[]; v_pick uuid;
begin
  select * into t from tasks where id = p_task;
  select array_agg(b order by ord) into v_pool
  from unnest(array[_demo_bot('ton'), _demo_bot('bank'), _demo_bot('nut')]) with ordinality as x(b, ord)
  where b <> t.requester_id
    and exists (select 1 from profiles where id = b)
    and can_run(b)
    and not is_blocked_between(b, t.requester_id);
  if v_pool is null then
    raise exception 'ไม่มีคนรับงานจำลองให้ใช้ — โหลดข้อมูลตัวอย่าง (seed) ก่อน';
  end if;
  select b into v_pick from unnest(v_pool) with ordinality as x(b, ord)
  where not exists (select 1 from runner_changes c where c.task_id = t.id and c.ant_id = b)
  order by ord limit 1;
  return coalesce(v_pick, v_pool[1]);
end $function$;
CREATE OR REPLACE FUNCTION public.cancel_task(p_actor uuid, p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_paid boolean;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยกเลิกได้เฉพาะงานของคุณ'; end if;
  if t.status not in ('open','awaiting_payment','paid') then
    raise exception 'คนรับงานเริ่มงานแล้ว ยกเลิกไม่ได้ — ใช้ “มีปัญหากับงานนี้” หรือ SOS';
  end if;
  v_paid := t.status = 'paid';
  update tasks set status = 'cancelled', expires_at = null, updated_at = now(),
    closed_reason = case when v_paid then 'คนฝากยกเลิก · คืนเงินเต็มจำนวน (DEMO)' else 'คนฝากยกเลิก' end
  where id = t.id;
  perform _event(t.id, 'cancelled');
  if v_paid then perform _refund_holds(t.id); end if;
  update task_bids set status = 'closed' where task_id = t.id and status = 'active';
  if t.listing_id is not null then update listings set status = 'available' where id = t.listing_id and status = 'reserved'; end if;
  if t.request_id is not null then update service_requests set status = 'removed' where id = t.request_id; end if;
  perform _system_message(t.thread_id, 'คนฝากยกเลิกงานนี้แล้ว');
  perform _notify(t.ant_id, 'คนฝากยกเลิกงาน', '"' || t.title || '" ถูกยกเลิกแล้ว', '/ant/jobs/' || t.id);
end $function$;
CREATE OR REPLACE FUNCTION public.release_task(p_actor uuid, p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_fl jsonb; v_i int; v_n int; v_m jsonb; v_amt int;
begin
  perform _require(p_actor);
  t := _lock_task(p_task);
  if t.requester_id <> p_actor then raise exception 'ยืนยันได้เฉพาะงานของคุณ'; end if;
  if t.kind <> 'freelance' then
    if t.status not in ('in_progress','delivered') then raise exception 'กดได้รับของได้หลังคนรับงานเริ่มงานแล้ว'; end if;
    perform _release_funds(t.id);
    return;
  end if;

  if t.status <> 'delivered' then raise exception 'อนุมัติได้หลังฟรีแลนซ์ส่งงานแล้ว'; end if;
  v_fl := t.freelance;
  v_i := _fl_current_ms(v_fl);
  v_n := jsonb_array_length(coalesce(v_fl->'milestones', '[]'::jsonb));
  if v_i is not null then
    v_fl := jsonb_set(v_fl, array['milestones', v_i::text, 'status'], '"released"');
    update tasks set freelance = v_fl, updated_at = now() where id = t.id;
  end if;

  if v_i is not null and v_i < v_n - 1 then
    -- งวดก่อนงวดสุดท้าย: โอนเฉพาะงวดนี้ แล้วกลับไปทำงวดถัดไป
    v_m := v_fl->'milestones'->v_i;
    v_amt := (v_m->>'amount')::int;
    update wallet_entries set amount = greatest(amount - v_amt, 0)
    where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
    insert into wallet_entries (user_id, task_id, label, amount, kind, milestone)
    values (t.ant_id, t.id, t.title || ' · งวดที่ ' || (v_i + 1) || ' ' || (v_m->>'title'), v_amt, 'release', v_i)
    on conflict (task_id, user_id, milestone) where milestone is not null do update
      set amount = excluded.amount, label = excluded.label, kind = 'release', at = now();
    perform _set_status(t.id, 'in_progress');
    perform _notify(t.ant_id, 'ลูกค้าอนุมัติงวดแล้ว',
      'งวดที่ ' || (v_i + 1) || ' “' || (v_m->>'title') || '” ฿' || v_amt || ' เข้ากระเป๋า (DEMO) · ทำงวดถัดไปต่อได้เลย', '/ant/jobs/' || t.id);
    perform _system_message(t.thread_id, 'ผู้จ้างอนุมัติงวดที่ ' || (v_i + 1) || ' “' || (v_m->>'title') || '” · ระบบโอน ฿' || v_amt
      || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO) · เริ่มงวดถัดไป');
    return;
  end if;

  -- งวดสุดท้าย / ไม่แบ่งงวด: ปิดงาน โอนยอดที่เหลือ · บริการได้ยอดงานจริงเพิ่ม (D-094)
  perform _release_funds(t.id);
  if t.freelance->>'gigId' is not null then
    update gigs set orders_done = orders_done + 1,
      recent_prices = (array_append(recent_prices, t.total))[greatest(1, cardinality(recent_prices) + 1 - 19):]
    where id = t.freelance->>'gigId';
  end if;
end $function$;
CREATE OR REPLACE FUNCTION public._release_funds(p_task text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare t tasks; v_amount int;
begin
  select * into t from tasks where id = p_task;
  v_amount := t.total;
  if t.kind = 'freelance' then
    select coalesce(min(amount), t.total) into v_amount from wallet_entries
    where task_id = t.id and user_id = t.ant_id and milestone is null and kind = 'hold';
  end if;
  update tasks set status = 'released', expires_at = null, updated_at = now() where id = t.id;
  perform _event(t.id, 'released');
  update profiles set requests_done = requests_done + 1 where id = t.requester_id;
  update profiles set ant_jobs_done = ant_jobs_done + 1 where id = t.ant_id;
  insert into wallet_entries (user_id, task_id, label, amount, kind)
  values (t.ant_id, t.id, t.title || ' · โอนเข้ากระเป๋าแล้ว', v_amount, 'release')
  on conflict (task_id, user_id) where milestone is null do update
    set kind = 'release', label = excluded.label, amount = excluded.amount, at = now();
  perform _notify(t.ant_id, 'ได้รับเงินแล้ว',
    'คนฝากกดได้รับของ "' || t.title || '" · ฿' || v_amount || ' เข้ากระเป๋า (DEMO)', '/ant/wallet');
  perform _system_message(t.thread_id,
    'คนฝากกด “ได้รับของแล้ว” · ระบบโอน ฿' || v_amount || ' ให้' || _user_name(t.ant_id) || 'แล้ว (DEMO)');
end $function$;

/* ---------- 4) ข้อมูลตัวอย่าง ---------- */
update public.activities set title = 'ฟุตซอลหลังเลิกเรียน' where id = 'a-3' and title = 'ฟุตซอลเย็นวันพุธ';
update public.storefronts set headline = 'รับทำสไลด์และอินโฟกราฟิก'
where user_id = '00000000-0000-4000-8000-000000000001' and headline = 'ร้านเล็ก ๆ ของฟ้า';
