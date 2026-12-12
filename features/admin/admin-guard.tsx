"use client";

import Link from "next/link";
import { data, useQuery } from "@/lib/data";
import { dataSourceMode } from "@/lib/supabase/env";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSkeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

/**
 * กันหน้า /admin (B-01): ฐานจริงเปิดได้เฉพาะบัญชีแอดมิน (profiles.is_admin)
 * โหมดข้อมูลจำลองไม่มีบัญชีแอดมินแยก → เปิดได้ตามเดิม (เดโมตัดสินข้อพิพาท)
 */
export function AdminGuard({ children }: { children: React.ReactNode }) {
  const mock = dataSourceMode() !== "supabase";
  const { data: me, loading } = useQuery(mock ? null : "me", () => data.getMe());
  if (mock) return <>{children}</>;
  if (loading && !me) return <PageSkeleton />;
  if (!me?.isAdmin)
    return (
      <EmptyState
        goose="error"
        title="หน้านี้สำหรับแอดมินเท่านั้น"
        description="เข้าสู่ระบบด้วยบัญชีแอดมินก่อน"
        action={
          <Button asChild>
            <Link href="/">กลับหน้าแรก</Link>
          </Button>
        }
      />
    );
  return <>{children}</>;
}
