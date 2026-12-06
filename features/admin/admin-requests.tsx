"use client";

import { ShieldCheck, ShieldX } from "lucide-react";
import { data, useQuery, type ModerationCategory } from "@/lib/data";
import { timeAgo } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ListSkeleton } from "@/components/ui/skeleton";

const CATEGORY_LABEL: Record<ModerationCategory, string> = {
  profanity: "คำหยาบ",
  sexual: "ทางเพศ/คุกคาม",
  companionship: "หาคู่/แก้เหงา",
  sex_work: "ขายบริการ",
  private_room: "นัดเข้าห้อง",
  violence: "ความรุนแรง",
  self_harm: "ทำร้ายตัวเอง",
  academic: "ทุจริตการศึกษา",
  substance: "สินค้าต้องห้าม",
  weapon: "อาวุธ",
  gamble: "การพนัน",
  account: "ขอรหัสผ่าน",
  money: "เงินกู้/โอนนอกแอป",
  contact: "ช่องทางติดต่อนอกแอป",
  price: "เกินเพดานราคา",
};

/**
 * บันทึกการคัดกรองอัตโนมัติ — ระบบตัดสินผ่าน/ไม่ผ่านเอง แอดมิน "ดูย้อนหลัง" เพื่อปรับคลังคำ
 * ไม่มีคิวอนุมัติ (ตามที่ตกลงกับผู้ใช้: ไม่ต้องให้แอดมินเป็นคนอนุมัติ)
 */
export function AdminRequestsScreen() {
  const { data: log, loading } = useQuery("admin:moderation-log", () => data.listModerationLog());
  const { data: users } = useQuery("users", () => data.listUsers());

  return (
    <>
      <div className="mb-4">
        <h1 className="text-2xl font-bold">การคัดกรองอัตโนมัติ</h1>
        <p className="text-sm text-ink-muted">
          โพสต์และข้อความที่ระบบบล็อกเองทันที — ไม่ต้องอนุมัติ ใช้ดูย้อนหลังเพื่อปรับคลังคำใน lib/moderation.ts
        </p>
      </div>
      <Card tone="grass" className="mb-4 flex items-start gap-3 p-4 text-sm text-ink-soft">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-grass-700" aria-hidden />
        <p>
          ตรวจ: คำหยาบทุกรูปแบบ (รวมการเว้นวรรค/ใส่จุด/ตัวซ้ำเพื่อเลี่ยง) · เนื้อหาทางเพศและคุกคาม · หาคู่/แก้เหงา · ขายบริการ ·
          นัดเข้าห้อง · สินค้าต้องห้าม · ทุจริตการศึกษา · เงินกู้/โอนนอกแอป · ขอรหัสผ่าน · ช่องทางติดต่อนอกแอป
        </p>
      </Card>
      {loading && !log ? (
        <ListSkeleton rows={3} />
      ) : log && log.length ? (
        <ul className="flex flex-col gap-3">
          {log.map((e) => (
            <li key={e.id}>
              <Card className="flex flex-col gap-2 p-4">
                <div className="flex items-center gap-2">
                  <ShieldX className="size-5 shrink-0 text-red-700" aria-hidden />
                  <span className="font-semibold">บล็อกแล้ว · {e.where}</span>
                  <span className="ml-auto text-xs text-ink-muted">{timeAgo(e.at)}</span>
                </div>
                <p className="rounded-xl bg-cream px-3 py-2 text-sm text-ink-soft">“{e.excerpt}”</p>
                <div className="flex flex-wrap gap-1.5">
                  {e.categories.map((c) => (
                    <Badge key={c} tone="red" size="sm">
                      {CATEGORY_LABEL[c]}
                    </Badge>
                  ))}
                </div>
                <p className="text-xs text-ink-muted">โดย {users?.find((u) => u.id === e.userId)?.name ?? e.userId}</p>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState goose="empty" title="ยังไม่มีโพสต์ที่ถูกบล็อก" />
      )}
    </>
  );
}
