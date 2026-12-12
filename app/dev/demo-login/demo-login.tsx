"use client";

/**
 * เครื่องมือทีม (DEMO): เข้าบัญชีตัวอย่างในโหมด backend จริง โดยไม่ต้องรอ OTP
 * ใช้ตอนพรีเซนต์ เช่น เปิด 2 เบราว์เซอร์ — ฟ้า (ผู้ฝาก) กับ ต้น (มด)
 * ทำงานเฉพาะเมื่อเซิร์ฟเวอร์ตั้ง ALLOW_DEMO_RPC=true และ NEXT_PUBLIC_DATA_SOURCE=supabase
 */
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";
import { dataSourceMode } from "@/lib/supabase/env";

const PERSONAS = [
  { key: "kmutt", label: "ฟ้า · คน มจธ. (ผู้ฝาก)", hint: "ฝากงาน สั่งอาหาร ตลาด" },
  { key: "ant", label: "ต้น · มด (ผู้รับงาน)", hint: "รับงาน ส่งของ เสนอราคา" },
  { key: "admin", label: "แอดมิน", hint: "ตรวจบัตร ตัดสินข้อพิพาท รายงาน · ต้องใส่รหัสของทีม" },
  { key: "external", label: "บุคคลทั่วไป", hint: "จ้างฟรีแลนซ์และทักแชทได้ · รับงานไม่ได้" },
] as const;

export function DemoLogin() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState("");

  if (dataSourceMode() !== "supabase") {
    return <p className="p-6 text-sm">หน้านี้ใช้ได้เฉพาะโหมด backend จริง (NEXT_PUBLIC_DATA_SOURCE=supabase)</p>;
  }

  const signIn = async (persona: string) => {
    setBusy(persona);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(persona === "admin" ? { persona, key: key.trim() } : { persona }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; access_token?: string; refresh_token?: string };
      if (!res.ok || !body.access_token || !body.refresh_token) throw new Error(body.error ?? "เข้าบัญชีตัวอย่างไม่สำเร็จ");
      const { error: sessionError } = await createClient().auth.setSession({ access_token: body.access_token, refresh_token: body.refresh_token });
      if (sessionError) throw new Error(sessionError.message);
      window.location.assign(persona === "ant" ? "/ant" : persona === "admin" ? "/admin" : "/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "เข้าบัญชีตัวอย่างไม่สำเร็จ");
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto flex max-w-md flex-col gap-3 p-6">
      <h1 className="text-lg font-semibold">เข้าบัญชีตัวอย่าง (เดโม)</h1>
      <p className="text-sm text-muted-foreground">สำหรับทีมโครงงานเท่านั้น · ข้อมูลเป็นของจริงในฐานข้อมูล Supabase</p>
      {PERSONAS.map((p) => (
        <Button
          key={p.key}
          data-demo-persona={p.key}
          onClick={() => signIn(p.key)}
          disabled={busy !== null || (p.key === "admin" && !key.trim())}
          className="h-auto flex-col items-start py-3"
        >
          <span>{busy === p.key ? "กำลังเข้า…" : p.label}</span>
          <span className="text-xs font-normal opacity-80">{p.hint}</span>
        </Button>
      ))}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">รหัสของทีม (เฉพาะบัญชีแอดมิน)</span>
        <Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="รหัสเดียวกับปุ่มเริ่มข้อมูลเดโมใหม่" />
        <span className="mt-1 block text-xs text-ink-muted">แอดมินเห็นข้อมูลส่วนตัวของผู้ใช้ทุกคน จึงล็อกไว้ให้เฉพาะทีม</span>
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </main>
  );
}
