/**
 * รูปถ่ายสินค้าตัวอย่างในตลาด (ประกาศ l-1…l-16) — ใช้ร่วมกันทั้ง mock และ Supabase
 * ตาราง public.listings ยังไม่มีคอลัมน์ photo → ฝั่ง Supabase เติมรูปจาก map นี้ตาม id (ไม่งั้นตลาดบนเว็บจริงเป็นอีโมจิทั้งหมด)
 * ไฟล์อยู่ใน public/products และ public/food/stock (ที่มา: CREDITS.md ในโฟลเดอร์นั้น)
 */
export const SEED_LISTING_PHOTOS: Record<string, string> = {
  "l-1": "/products/books.jpg",
  "l-2": "/products/calculator.jpg",
  "l-3": "/products/fan.jpg",
  "l-4": "/products/tshirt.jpg",
  "l-5": "/products/badminton.jpg",
  "l-8": "/products/crochet-orange.jpg",
  "l-9": "/food/stock/thaitea.webp",
  "l-10": "/food/stock/pea.webp",
  "l-11": "/products/notebook.jpg",
  "l-12": "/products/sticker-sheet.jpg",
  "l-13": "/food/stock/kapraw_egg.webp", // กะเพราไข่ดาว (rice-egg.jpg เป็นรูปบิบิมบับ · D-125)
  "l-14": "/food/stock/toast.webp",
  "l-15": "/products/sandwich.jpg",
  "l-16": "/products/banana-cake.jpg",
};
