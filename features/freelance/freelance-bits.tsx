import Link from "next/link";
import { BadgeCheck, ChevronRight, Laptop, MapPin, MessageCircle, ShieldCheck, Wallet, type LucideIcon } from "lucide-react";
import { ArtIcon } from "@/components/ui/art-icon";
import { ArtGlyph, StarGlyph } from "@/components/ui/task-art";
import type { Gig, MilestonePlan, UserSummary, WorkMode } from "@/lib/data";
import { baht } from "@/lib/format";
import { TONE_SOFT_BG } from "@/lib/services";
import { ALL_SKILLS_EMOJI, SKILL_EMOJI, skillOf, toMilestones, typeLabel, WORK_MODE, type SkillEntry } from "@/lib/skills";
import type { SkillCategory } from "@/lib/data/types";
import { Avatar } from "@/components/ui/avatar";
import { EmojiArt } from "@/components/ui/market-art";
import { cn } from "@/lib/utils";

/** ค่าสำหรับ <input type="datetime-local"> (เวลาท้องถิ่น "YYYY-MM-DDTHH:mm") */
export function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** เวลาตอนนี้ (ใช้เป็น min ของช่องวันเวลานัด) — ส่งเป็นฟังก์ชันให้ useState(nowLocalInput) */
export const nowLocalInput = () => toLocalInput(new Date());

export const TONE_ICON: Record<string, string> = {
  orange: "text-orange-700",
  sky: "text-sky-700",
  grass: "text-grass-700",
  sun: "text-sun-700",
  red: "text-red-700",
  ink: "text-ink",
};

/** ปุ่มหมวด (ไอคอนในกล่องมน + ชื่อ) — แบบเดียวกับปุ่มบริการงานในมอ · มี href = ลิงก์ ไม่มี = ปุ่มเลือก */
export function SkillIcon({ skill, href, selected, onClick }: { skill: Pick<SkillEntry, "label" | "short"> & { key?: SkillCategory }; href?: string; selected?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className={cn("press grid size-13 place-items-center rounded-2xl group-active:scale-95", selected && "bg-orange-50 ring-2 ring-orange-500 ring-offset-2 ring-offset-cream")}>
        {/* ไอคอนเป็นสีเสมอ ที่เลือกอยู่ดูจากกรอบส้ม + ตัวหนา (D-096 · ผู้ใช้ไม่อยากเห็นปุ่มเทา) */}
        <ArtIcon emoji={skill.key ? SKILL_EMOJI[skill.key] : ALL_SKILLS_EMOJI} />
      </span>
      <span className={cn("text-center text-xs leading-tight", selected ? "font-semibold text-ink" : "font-medium text-ink-soft")}>{skill.short}</span>
    </>
  );
  const cls = "group flex w-full flex-col items-center gap-1.5 rounded-2xl py-1 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30";
  if (href)
    return (
      <Link href={href} aria-label={skill.label} className={cls}>
        {body}
      </Link>
    );
  return (
    <button type="button" role="radio" aria-checked={selected} aria-label={skill.label} onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

/** รูปปกบริการ = รูปผลงานชิ้นแรกที่มีรูป (หรือรูปของผลงานเอง) · ยังไม่มีรูป = อีโมจิบนพื้นสีอ่อน */
export function coverPhoto(gig: { photo?: string; portfolio?: { photo?: string }[] }) {
  return gig.photo ?? gig.portfolio?.find((p) => p.photo)?.photo;
}

export function GigCover({
  gig,
  className,
  eager = false,
}: {
  gig: Pick<Gig, "emoji" | "tone"> & { photo?: string; portfolio?: { photo?: string }[] };
  className?: string;
  /** โหลดรูปทันที (แกลเลอรีที่เลื่อนวนต้องไม่กะพริบ) */ eager?: boolean;
}) {
  const src = coverPhoto(gig);
  if (src)
    // eslint-disable-next-line @next/next/no-img-element -- รูปผลงานตัวอย่างใน public/freelance (CC0) หรือรูปที่ฟรีแลนซ์อัปโหลด
    return <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding={eager ? "sync" : "auto"} className={cn("block overflow-hidden rounded-2xl bg-cream-deep object-cover", className)} />;
  return (
    <span className={cn("grid place-items-center overflow-hidden rounded-2xl", TONE_SOFT_BG[gig.tone], className)}>
      <EmojiArt emoji={gig.emoji} className="size-[58%]" />
    </span>
  );
}

/** ป้ายวิธีทำงาน: ออนไลน์ / นัดเจอ / ได้ทั้งสองแบบ */
export function WorkModeTag({ mode, className }: { mode: WorkMode; className?: string }) {
  const Icon = mode === "online" ? Laptop : MapPin;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
        mode === "online" ? "bg-sky-100 text-sky-700" : mode === "onsite" ? "bg-sun-100 text-sun-700" : "bg-grass-100 text-grass-700",
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {WORK_MODE[mode].short}
    </span>
  );
}

/** การ์ดบริการในรายการ: ปก · ชื่อ · คนรับทำ (มจธ.) · วิธีทำงาน · ดาว · ราคาเริ่มต้น */
export function GigCard({ gig, owner, compact = false, dense = false }: { gig: Gig; owner?: UserSummary; compact?: boolean; /** เล็กสุด: ใช้ในรายการยาว (หน้าหมวด) */ dense?: boolean }) {
  if (dense) {
    return (
      <Link href={`/freelance/${gig.id}`} className="press flex gap-3 rounded-[20px] bg-white p-2.5 shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30">
        <GigCover gig={gig} className="size-[76px] shrink-0 rounded-[10px]" />
        <span className="flex min-w-0 flex-1 flex-col justify-between gap-1">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug text-ink">{gig.title}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            {owner ? <Avatar name={owner.name} tone={owner.tone} src={owner.avatar} size="2xs" /> : null}
            <span className="truncate">{owner ? owner.name : null}</span>
            <WorkModeTag mode={gig.mode} className="ml-auto shrink-0 !px-1.5 !py-0 !text-[11px]" />
          </span>
          <span className="flex items-center justify-between gap-2 text-xs text-ink-soft">
            <span className="flex items-center gap-1">
              <StarGlyph className="text-[12px]" />
              {gig.ordersDone ? (
                <>
                  <b className="text-ink">{gig.rating.toFixed(1)}</b> · จ้างแล้ว {gig.ordersDone}
                </>
              ) : (
                <b className="text-ink">บริการใหม่</b>
              )}
            </span>
            <span className="text-ink-muted">
              เริ่ม <b className="text-base text-ink">{baht(gig.minPrice)}</b>
            </span>
          </span>
        </span>
      </Link>
    );
  }
  return (
    <Link
      href={`/freelance/${gig.id}`}
      className={cn("press flex bg-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30", compact ? "gap-3 rounded-[20px] p-2.5" : "gap-3 rounded-[22px] p-3")}
    >
      <GigCover gig={gig} className={cn("shrink-0 rounded-[10px]", compact ? "size-[78px]" : "size-[88px]")} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("line-clamp-2 font-semibold leading-snug text-ink", compact && "text-[15px]")}>{gig.title}</span>
        {owner ? (
          <span className="mt-1 flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <Avatar name={owner.name} tone={owner.tone} src={owner.avatar} size="xs" />
            <span className="truncate">
              {owner.name} · {owner.faculty.replace(/^คณะ/, "")}
            </span>
          </span>
        ) : null}
        <span className={cn("mt-auto flex items-end justify-between gap-2", compact ? "pt-1" : "pt-1.5")}>
          <span className={cn("flex flex-col text-xs text-ink-soft", compact ? "gap-0.5" : "gap-1")}>
            {compact ? null : <WorkModeTag mode={gig.mode} className="w-fit" />}
            <span className="flex items-center gap-1">
              <StarGlyph className="text-[12px]" />
              {gig.ordersDone ? (
                <>
                  <b className="text-ink">{gig.rating.toFixed(1)}</b> · จ้างแล้ว {gig.ordersDone}
                </>
              ) : (
                <b className="text-ink">บริการใหม่</b>
              )}
            </span>
          </span>
          <span className="text-right text-xs text-ink-muted">
            เริ่ม <b className={cn("text-ink", compact ? "text-[15px]" : "text-base")}>{baht(gig.minPrice)}</b>
          </span>
        </span>
      </span>
    </Link>
  );
}

/**
 * การ์ดบริการแนวตั้งแบบ Fastwork: ปกใหญ่ · คนรับทำ · ชื่อบริการ · ดาว · เส้นคั่น · ราคาเริ่มต้น
 * fluid = เต็มช่องในตาราง 2 คอลัมน์ (หน้าหมวด) · ไม่ fluid = กว้างคงที่สำหรับแถวเลื่อนข้าง
 */
export function GigTile({ gig, owner, fluid = false }: { gig: Gig; owner?: UserSummary; fluid?: boolean }) {
  return (
    <Link
      href={`/freelance/${gig.id}`}
      className={cn(
        "press flex shrink-0 flex-col overflow-hidden rounded-[22px] bg-white shadow-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
        fluid ? "h-full w-full" : "w-[172px]",
      )}
    >
      <span className="relative block">
        <GigCover gig={gig} className="aspect-[4/3] h-auto w-full rounded-none" />
        <WorkModeTag mode={gig.mode} className="absolute left-2 top-2 shadow-soft" />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 p-3">
        {owner ? (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <Avatar name={owner.name} tone={owner.tone} src={owner.avatar} size="xs" />
            <span className="truncate">{owner.name}</span>
          </span>
        ) : null}
        <span className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{gig.title}</span>
        <span className="flex items-center gap-1 text-xs text-ink-soft">
          <StarGlyph className="text-[12px]" />
          {gig.ordersDone ? (
            <>
              <b className="text-ink">{gig.rating.toFixed(1)}</b>
              <span className="truncate text-ink-muted">· จ้างแล้ว {gig.ordersDone}</span>
            </>
          ) : (
            <b className="text-ink">บริการใหม่</b>
          )}
        </span>
        <span className="mt-auto border-t border-line pt-2 text-right text-xs text-ink-muted">
          เริ่มต้น <b className="text-base text-ink">{baht(gig.minPrice)}</b>
        </span>
      </span>
    </Link>
  );
}

/**
 * แผนแบ่งจ่ายเป็นงวด (ใบเสนอราคา/ข้อเสนอ/แพ็กเกจ) — ผู้จ้างจ่ายครั้งเดียว ระบบโอนทีละงวดเมื่ออนุมัติ
 * viewer "freelancer" = ฟรีแลนซ์ดูของตัวเอง (ผู้จ้างเป็นคนอนุมัติ ไม่ใช่ "คุณ")
 */
export function MilestonePlanLine({ price, plan, className, viewer = "client" }: { price: number; plan?: MilestonePlan[]; className?: string; viewer?: "client" | "freelancer" }) {
  const ms = toMilestones(price, plan);
  if (!ms) return null;
  return (
    <p className={cn("rounded-xl bg-grass-100/70 px-3 py-2 text-xs text-ink-soft", className)}>
      <b className="text-ink">แบ่งโอน {ms.length} งวด</b> ·{" "}
      {ms.map((m, i) => (
        <span key={m.title}>
          {i ? " → " : ""}
          {m.title} {baht(m.amount)}
        </span>
      ))}
      <span className="block">{viewer === "freelancer" ? "ผู้จ้างจ่ายครั้งเดียวให้ระบบถือไว้ ระบบโอนให้คุณทีละงวดเมื่อผู้จ้างอนุมัติ" : "จ่ายครั้งเดียวให้ระบบถือไว้ ระบบโอนให้ฟรีแลนซ์ทีละงวดเมื่อคุณอนุมัติ"}</span>
    </p>
  );
}

/** ทางสำรอง: หาคนไม่เจอ → โพสต์งานให้ฟรีแลนซ์เสนอราคา (แสดงท้ายรายการ/ผลค้นหา ไม่ใช่ทางหลัก) · q = คำที่ค้นอยู่ ใช้เป็นหัวข้องาน */
export function PostJobHint({ className, q, cat }: { className?: string; q?: string; cat?: string }) {
  const qs = new URLSearchParams({ ...(cat ? { cat } : {}), ...(q ? { q } : {}) }).toString();
  return (
    <Link
      href={qs ? `/freelance/post?${qs}` : "/freelance/post"}
      className={cn(
        "press flex items-center gap-3 rounded-2xl border border-dashed border-orange-500/50 bg-white px-3.5 py-3 outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
        className,
      )}
    >
      <ArtGlyph emoji="📣" className="text-[20px]" />
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold text-ink">ไม่เจอคนที่ใช่? โพสต์งาน</span>
        <span className="block text-xs text-ink-muted">บอกว่าอยากได้อะไร ให้ฟรีแลนซ์เสนอราคาเข้ามาให้เลือก</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-muted" aria-hidden />
    </Link>
  );
}

/** ป้ายหมวดของบริการ */
export function SkillTag({ gig }: { gig: Pick<Gig, "category" | "customType"> }) {
  const s = skillOf(gig.category);
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", TONE_SOFT_BG[s.tone], TONE_ICON[s.tone])}>
      <ArtGlyph emoji={SKILL_EMOJI[gig.category]} className="text-[13px]" />
      {typeLabel(gig)}
    </span>
  );
}

/** คำค้นของบริการ — แตะเพื่อหาบริการที่คล้ายกันทุกหมวด */
export function GigTags({ tags }: { tags?: string[] }) {
  if (!tags?.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="คำค้นของบริการนี้">
      {tags.map((t) => (
        <li key={t}>
          <Link
            href={`/freelance/category/all?q=${encodeURIComponent(t)}`}
            className="inline-flex min-h-8 items-center rounded-full bg-cream-deep px-3 text-xs font-medium text-ink-soft outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30"
          >
            #{t}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const HIRE_STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: BadgeCheck, title: "เลือกคนจากผลงาน แล้วทักแชท", body: "นักศึกษา มจธ. ยืนยันตัวตนแล้วทุกคน · คุยรายละเอียดก่อน ยังไม่เสียเงิน" },
  { icon: MessageCircle, title: "ฟรีแลนซ์ส่งข้อเสนอให้เช็ก", body: "กรอกรายละเอียดงาน ราคา และกำหนดส่ง ตามที่คุยกัน — คุณตรวจแล้วกดยอมรับหรือปฏิเสธ" },
  { icon: Wallet, title: "เงินพักที่ระบบกลางก่อน", body: "ยังไม่โอนให้ฟรีแลนซ์ · ยกเลิกก่อนเริ่มงานได้เงินคืนเต็มจำนวน หลังเริ่มงานคืนตามงวดที่ยังไม่อนุมัติ" },
  { icon: ShieldCheck, title: "ตรวจงานครบ ถึงโอนเงิน", body: "ไม่ตรงใจกดขอแก้ได้ · อนุมัติแล้วระบบถึงโอนให้ฟรีแลนซ์" },
];

/** วิธีจ้าง 4 ขั้น (สร้างความมั่นใจให้ผู้จ้าง โดยเฉพาะบุคคลทั่วไป) */
export function HireSteps({ className }: { className?: string }) {
  return (
    <ol className={cn("grid grid-cols-2 gap-2", className)} aria-label="วิธีจ้าง">
      {HIRE_STEPS.map((s, i) => (
        <li key={s.title} className="flex flex-col gap-1 rounded-2xl bg-white p-3 shadow-soft">
          <span className="flex items-center gap-2">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-orange-100 text-xs font-bold text-orange-700">{i + 1}</span>
            <s.icon className="size-4 text-ink-soft" aria-hidden />
          </span>
          <span className="text-sm font-semibold leading-snug text-ink">{s.title}</span>
          <span className="text-xs leading-snug text-ink-muted">{s.body}</span>
        </li>
      ))}
    </ol>
  );
}
