/** ฟรีแลนซ์ใช้ฐานจริงหรือยัง (ตั้งตอน build ด้วย NEXT_PUBLIC_FREELANCE_DB=1) — แยกไฟล์ไว้ให้ bridge.ts ใช้ได้โดยไม่ import วนกัน */
export const FREELANCE_DB = process.env.NEXT_PUBLIC_FREELANCE_DB === "1";
