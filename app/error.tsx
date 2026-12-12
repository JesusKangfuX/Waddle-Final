"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/** หน้าไหนพังตอนรัน → ข้อความไทย + ลองใหม่/กลับหน้าแรก แทนจอขาวภาษาอังกฤษ (B-65) */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-4">
      <EmptyState
        goose="error"
        gooseSize={160}
        title="หน้านี้มีปัญหา"
        description="ระบบขัดข้องระหว่างแสดงหน้านี้ ลองใหม่อีกครั้ง หรือกลับไปหน้าแรก"
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => retry()}>ลองใหม่</Button>
            <Button asChild variant="secondary">
              <Link href="/">กลับหน้าแรก</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
