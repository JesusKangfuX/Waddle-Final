import { Fragment } from "react";

/**
 * ตัดบรรทัดเฉพาะที่ช่องว่าง — กันคำไทยถูกหั่นกลางคำ (เช่น "มหา/ลัย" ที่พจนานุกรมตัดคำไม่รู้จัก)
 * ใส่ช่องว่างระหว่างวลีที่ยอมให้ขึ้นบรรทัดใหม่ได้
 */
export function KeepWords({ text }: { text: string }) {
  const parts = text.split(" ");
  return (
    // data-i18n-group: ตัวแปลภาษาอังกฤษแปลรวมทั้งข้อความ (D-110)
    <span data-i18n-group="">
      {parts.map((w, i) => (
        <Fragment key={i}>
          <span className="keep-word whitespace-nowrap">{w}</span>
          {i < parts.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
