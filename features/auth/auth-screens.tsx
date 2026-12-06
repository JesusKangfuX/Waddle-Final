"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GraduationCap, MapPin, Phone, ShieldCheck, Sparkles } from "lucide-react";
import { data, useMutation } from "@/lib/data";
import { Goose } from "@/components/goose/goose";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";

const POINTS = [
  { icon: Sparkles, title: "ต้องการอะไรก็โพสต์ได้", body: "มดในมอเสนอราคามาในแชท เลือกคนที่ใช่" },
  { icon: MapPin, title: "นัดที่จุดนัดรับ", body: "ไม่ต้องบอกเลขห้องกับคนแปลกหน้า" },
  { icon: ShieldCheck, title: "มีคนรับงานก่อน แล้วค่อยจ่าย", body: "เงินพักกลางจนได้ของ (DEMO)" },
];

/** W1 ต้อนรับ (มินิมอล) — ห่านน้อยกับมดคู่หูทักทาย */
export function WelcomeScreen() {
  return (
    <div className="flex min-h-dvh flex-col px-5 pb-[calc(24px+env(safe-area-inset-bottom))] pt-10">
      <p className="mx-auto w-fit rounded-full bg-white px-3 py-1 text-xs font-medium text-ink-muted shadow-pop-sm">มจธ. บางมด · โครงงานรายวิชา</p>
      <div className="relative mx-auto mt-4">
        <span aria-hidden className="absolute inset-x-8 bottom-4 top-12 rounded-full bg-orange-50" />
        <Goose state="wave" size={220} withAnt className="relative" label="ห่านน้อยกับมดน้อยคู่หูโบกปีกทักทาย" />
      </div>
      <h1 className="mt-2 text-center text-[40px] font-bold leading-none tracking-tight">Waddle</h1>
      <p className="mt-2 text-center text-ink-muted">ฝากอะไรก็ได้ในรั้วมหาลัย คน มจธ. ช่วยกันหิ้ว</p>
      <ul className="mt-6 flex flex-col gap-2">
        {POINTS.map((p) => (
          <li key={p.title} className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-card">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-700">
              <p.icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{p.title}</span>
              <span className="text-sm text-ink-muted">{p.body}</span>
            </span>
          </li>
        ))}
      </ul>
      <Button asChild size="lg" className="mt-auto w-full">
        <Link href="/login">เริ่มใช้งาน</Link>
      </Button>
    </div>
  );
}

/** W2 เข้าสู่ระบบ: คน มจธ. ใช้อีเมลมหาวิทยาลัย · บุคคลทั่วไปใช้ Google / Facebook / เบอร์โทร */
export function LoginScreen() {
  const router = useRouter();
  const [ack, setAck] = useState(false);
  const [tried, setTried] = useState(false);
  const signIn = useMutation(data.demoSignInAs);
  const [busy, setBusy] = useState<string | null>(null);

  const go = async (persona: "kmutt" | "external", via?: "google" | "facebook" | "phone") => {
    setTried(true);
    if (!ack) return;
    setBusy(via ?? persona);
    const r = await signIn.mutate(persona, via);
    setBusy(null);
    if (r.ok) router.replace("/");
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex items-end justify-between px-5 pt-10">
        <div>
          <p className="text-sm text-ink-muted">Waddle</p>
          <h1 className="text-[32px] font-bold leading-tight tracking-tight">เข้าสู่ระบบ</h1>
        </div>
        <Goose state="idle" size={110} decorative />
      </div>
      <div className="flex flex-1 flex-col gap-5 px-5 pb-8 pt-6">
        <Card className="flex flex-col gap-3 p-5">
          <p className="font-semibold">นักศึกษา / บุคลากร มจธ.</p>
          <Button size="lg" className="w-full" onClick={() => go("kmutt")} loading={busy === "kmutt"}>
            <GraduationCap aria-hidden /> เข้าด้วยอีเมล @kmutt.ac.th
          </Button>
          <p className="text-xs text-ink-muted">ฝากงาน รับงาน และเปิดร้านได้ หลังยืนยันบัตรนักศึกษา</p>
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <p className="font-semibold">บุคคลทั่วไป</p>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="secondary" onClick={() => go("external", "google")} loading={busy === "google"}>
              Google
            </Button>
            <Button variant="secondary" onClick={() => go("external", "facebook")} loading={busy === "facebook"}>
              Facebook
            </Button>
            <Button variant="secondary" onClick={() => go("external", "phone")} loading={busy === "phone"}>
              <Phone aria-hidden /> เบอร์โทร
            </Button>
          </div>
          <p className="text-xs text-ink-muted">ดูได้อย่างเดียวจนกว่าจะยืนยันบัตรประชาชน จากนั้นฝากงานและสั่งของได้</p>
        </Card>

        <label htmlFor="login-ack" className="flex items-start gap-3 text-sm text-ink-soft">
          <Checkbox id="login-ack" checked={ack} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" aria-invalid={tried && !ack ? true : undefined} />
          <span>
            ฉันอ่านและยอมรับ{" "}
            <Link href="/safety" className="font-semibold text-orange-700 underline underline-offset-2">
              กฎความปลอดภัย
            </Link>{" "}
            รวมถึงห้ามสินค้าต้องห้ามและงานทุจริตการศึกษา
          </span>
        </label>
        {tried && !ack ? (
          <p role="alert" className="-mt-3 pl-9 text-sm font-medium text-red-700">
            ยอมรับกฎก่อนเข้าสู่ระบบ
          </p>
        ) : null}
        <p className="mt-auto text-center text-xs text-ink-muted">DEMO · โครงงานรายวิชา ไม่มีการเก็บเงินจริง ไม่ส่งข้อมูลออกนอกเครื่อง</p>
      </div>
    </div>
  );
}
