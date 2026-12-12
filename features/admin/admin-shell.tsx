"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { AdminGuard } from "@/features/admin/admin-guard";

const NAV = [
  { href: "/admin", label: "แดชบอร์ด" },
  { href: "/admin/requests", label: "คัดกรองอัตโนมัติ" },
  { href: "/admin/disputes", label: "ข้อพิพาท" },
  { href: "/admin/reports", label: "รายงาน" },
  { href: "/admin/users", label: "ผู้ใช้" },
  { href: "/admin/listings", label: "ประกาศ" },
];

/** โครงหน้า Admin — mobile-first แต่กว้างได้บนเดสก์ท็อป */
function AdminNavWithPath() {
  return <AdminNav pathname={usePathname()} />;
}

function AdminNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="เมนู Admin" className="no-scrollbar mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 pb-2">
      {NAV.map((n) => {
        const active = n.href === "/admin" ? pathname === "/admin" : pathname.startsWith(n.href);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-semibold",
              active ? "bg-orange-500 text-ink" : "text-white hover:bg-white/10",
            )}
          >
            {n.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line bg-ink text-white">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <Link href="/profile" aria-label="กลับแอป" className="grid size-11 place-items-center rounded-full border border-white/40">
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <p className="flex-1 font-display text-lg font-bold">Waddle Admin</p>
          <span className="rounded-full bg-sun-400 px-2.5 py-0.5 text-xs font-bold text-ink">DEMO</span>
        </div>
        <Suspense fallback={<AdminNav pathname="" />}>
          <AdminNavWithPath />
        </Suspense>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-5">
        <AdminGuard>{children}</AdminGuard>
      </main>
    </div>
  );
}
