import { redirect } from "next/navigation";

/** ขายของมีทางเดียว = เปิดร้าน (ร้านที่เปิดแล้วจะถูกพาไปหน้าจัดการร้านเอง) */
export default function Page() {
  redirect("/shop/new");
}
