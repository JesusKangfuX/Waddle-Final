/**
 * จุดเดียวที่หน้าจอเรียกข้อมูล — เฟส 0–5 ชี้ไป mock, เฟส 6 สลับเป็น supabase
 * (แก้แค่บรรทัด import ของ `data` และ hooks)
 */
export * from "./types";
export type { DataSource, NewActivityInput, NewListingInput, NewLostFoundInput, NewOfferInput, NewProductInput, NewRequestInput, NewShopInput, NewTaskInput } from "./source";
export { data } from "./mock";
export { useQuery, useMutation } from "./hooks";
