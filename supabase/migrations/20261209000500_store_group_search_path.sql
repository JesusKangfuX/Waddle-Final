-- advisor 0011: ตรึง search_path ของ _store_group (ฟังก์ชันใหม่ใน v2-3)
alter function public._store_group(public.stores) set search_path = public;
