"use client";

import { setPrefs, usePrefs, type Lang } from "@/lib/prefs";
import { cn } from "@/lib/utils";

const LANGS: { key: Lang; label: string }[] = [
  { key: "th", label: "ไทย" },
  { key: "en", label: "English" },
];

/**
 * สลับภาษา ไทย | English — ใช้ได้โดยไม่ต้องเข้าสู่ระบบ (หน้าแรก/เข้าสู่ระบบ · B-53)
 * ชื่อภาษาเขียนด้วยภาษานั้นเอง จึงไม่แปล (translate="no") · เลือกแล้วโหลดหน้าใหม่
 */
export function LanguageToggle({ className, labelledBy }: { className?: string; labelledBy?: string }) {
  const { lang } = usePrefs();
  const choose = (next: Lang) => {
    if (next === lang) return;
    setPrefs({ lang: next });
    window.location.reload();
  };
  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : "ภาษา / Language"}
      translate="no"
      className={cn("inline-flex shrink-0 rounded-full bg-cream-deep p-1", className)}
    >
      {LANGS.map((l) => (
        <button
          key={l.key}
          type="button"
          role="radio"
          lang={l.key}
          aria-checked={lang === l.key}
          onClick={() => choose(l.key)}
          className={cn("press h-9 rounded-full px-3.5 text-sm font-semibold transition-colors", lang === l.key ? "bg-white text-ink shadow-pop-sm" : "text-ink-muted hover:text-ink")}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
