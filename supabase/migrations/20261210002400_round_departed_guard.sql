-- รอบสั่งรวมที่ออกไปแล้ว: เลือกเข้าตะกร้าไม่ได้ (เดิมกันแค่ตอน checkout_cart · หน้าจอยังพาเข้ารอบเมื่อคืนได้)
create or replace function public.cart_set_round(p_actor uuid, p_round text)
returns void language plpgsql security definer set search_path = public as $$
declare c carts; r order_rounds;
begin
  perform _require(p_actor);
  c := _cart_for_update(p_actor);
  if p_round is null then
    update carts set round_id = null where user_id = p_actor;
    return;
  end if;
  select * into r from order_rounds where id = p_round;
  if not found then raise exception 'ไม่พบรอบสั่งรวมนี้'; end if;
  if r.depart_at <= now() then raise exception 'รอบนี้ออกไปแล้ว — สั่งแบบปกติ หรือรอรอบถัดไป'; end if;
  if r.slots_left <= 0 then raise exception 'รอบนี้เต็มแล้ว'; end if;
  if c.store_id is not null and r.store_id <> c.store_id then raise exception 'รอบนี้เป็นของร้านอื่น'; end if;
  update carts set round_id = r.id, pickup_point_id = coalesce(r.pickup_point_id, pickup_point_id) where user_id = p_actor;
end $$;
