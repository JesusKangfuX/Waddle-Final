"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { voiceLength } from "@/lib/chat";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

export type RecordedVoice = { durationSec: number; src: string };

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/**
 * อัดเสียงด้วย MediaRecorder: แตะไมค์เริ่ม → แตะส่ง/ยกเลิก (ครบเวลาสูงสุดส่งให้อัตโนมัติ)
 * เดโมเก็บเป็น data URL ในเครื่อง — เฟส 6 อัปโหลดขึ้น storage แทน
 */
export function useVoiceRecorder(onDone: (v: RecordedVoice) => void, maxSec: number) {
  const [state, setState] = useState<"idle" | "starting" | "recording">("idle");
  const [elapsed, setElapsed] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const cancelled = useRef(false);
  const timer = useRef<number | null>(null);
  const done = useRef(onDone);

  useEffect(() => {
    done.current = onDone;
  });

  const release = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    recorder.current = null;
  };

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const cancel = () => {
    cancelled.current = true;
    stop();
  };

  const start = async () => {
    if (state !== "idle") return;
    if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast("เบราว์เซอร์นี้อัดเสียงไม่ได้ ลองพิมพ์ข้อความแทน", "error");
      return;
    }
    setState("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = s;
      const mimeType = MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(s, { mimeType, audioBitsPerSecond: 24_000 });
      chunks.current = [];
      cancelled.current = false;
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.current.push(e.data);
      };
      r.onstop = () => {
        const sec = (Date.now() - startedAt.current) / 1000;
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" });
        release();
        setState("idle");
        setElapsed(0);
        if (cancelled.current) return;
        if (sec < 1) {
          toast("ข้อความเสียงสั้นไป พูดอย่างน้อย 1 วินาที", "info");
          return;
        }
        const reader = new FileReader();
        reader.onload = () => done.current({ durationSec: Math.min(sec, maxSec), src: String(reader.result) });
        reader.readAsDataURL(blob);
      };
      recorder.current = r;
      r.start(250);
      startedAt.current = Date.now();
      setElapsed(0);
      setState("recording");
      timer.current = window.setInterval(() => {
        const sec = (Date.now() - startedAt.current) / 1000;
        setElapsed(sec);
        if (sec >= maxSec) stop();
      }, 200);
    } catch {
      release();
      setState("idle");
      toast("ใช้ไมโครโฟนไม่ได้ — อนุญาตการเข้าถึงไมค์ในเบราว์เซอร์ก่อน", "error");
    }
  };

  // ออกจากหน้าระหว่างอัด → ทิ้งเสียงนั้น
  useEffect(
    () => () => {
      cancelled.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      if (timer.current) window.clearInterval(timer.current);
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  return { state, elapsed, start, stop, cancel };
}

/** แท่งคลื่นเสียงหลอกที่คงที่ต่อข้อความ (ไม่ต้องถอดรหัสเสียงจริง) */
function waveform(seed: string, n: number) {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const base = 0.35 + ((h >>> 8) % 1000) / 1000 * 0.65;
    // ค่อย ๆ เบาลงที่หัวท้าย ให้ดูเป็นประโยค
    const edge = Math.min(1, (i + 1) / 4, (n - i) / 4);
    return Math.max(0.2, base * edge);
  });
}

/** บับเบิลข้อความเสียง: ปุ่มเล่น/หยุด + คลื่นเสียง + ความยาว */
export function VoiceMessage({ id, voice, mine }: { id: string; voice: { durationSec: number; src?: string }; mine: boolean }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const bars = useMemo(() => waveform(id, 26), [id]);
  const length = voiceLength(voice.durationSec);

  const toggle = async () => {
    const el = audio.current;
    if (!el || !voice.src) {
      toast("ข้อความเสียงตัวอย่าง (ไม่มีไฟล์เสียง)", "info");
      return;
    }
    if (playing) {
      el.pause();
      return;
    }
    try {
      await el.play();
    } catch {
      toast("เล่นข้อความเสียงไม่ได้", "error");
    }
  };

  return (
    <span className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-label={playing ? `หยุดข้อความเสียง ${length}` : `เล่นข้อความเสียง ${length}`}
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
          mine ? "bg-white text-ink" : "bg-orange-500 text-ink",
        )}
      >
        {playing ? <Pause className="size-4 fill-current" aria-hidden /> : <Play className="ml-0.5 size-4 fill-current" aria-hidden />}
      </button>
      <span className="flex h-7 items-center gap-[3px]" aria-hidden>
        {bars.map((b, i) => (
          <span
            key={i}
            className={cn("w-[3px] rounded-full", i / bars.length < progress ? "bg-ink" : mine ? "bg-ink/30" : "bg-ink/25")}
            style={{ height: `${Math.round(b * 100)}%` }}
          />
        ))}
      </span>
      <span className="min-w-9 text-sm font-semibold tabular-nums text-ink-soft">{length}</span>
      {voice.src ? (
        <audio
          ref={audio}
          src={voice.src}
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setProgress(Math.min(1, e.currentTarget.currentTime / Math.max(1, voice.durationSec)))}
          onEnded={() => {
            setPlaying(false);
            setProgress(0);
          }}
        />
      ) : null}
    </span>
  );
}
