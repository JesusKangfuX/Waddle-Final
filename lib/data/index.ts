/**
 * จุดเดียวที่หน้าจอเรียกข้อมูล — mock เป็นค่าเริ่มต้น · NEXT_PUBLIC_DATA_SOURCE=supabase ใช้ backend จริง (lib/data/active.ts)
 * หน้าจอ import จากไฟล์นี้เท่านั้น
 */
export * from "./types";
export type {
  DataSource,
  NewActivityInput,
  NewListingInput,
  NewLostFoundInput,
  NewOfferInput,
  NewProductInput,
  NewQuoteInput,
  QuoteRequestInput,
  NewGigInput,
  NewJobPostInput,
  NewProposalInput,
  NewRequestInput,
  NewShopInput,
  NewTaskInput,
} from "./source";
export { data } from "./active";
export { useQuery, useMutation } from "./hooks";
