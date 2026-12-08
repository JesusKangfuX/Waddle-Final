"use client";

import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";

/** ขนาดกรอบวงกลมในหน้าจอ (px) และขนาดรูปที่บันทึก (px) */
const STAGE = 240;
const OUT = 256;
const MAX_ZOOM = 4;

/**
 * ปรับรูปโปรไฟล์ให้พอดีวงกลมก่อนบันทึก (D-112): ลากเพื่อเลื่อน · เลื่อนแถบเพื่อซูม
 * รูปที่บันทึกตรงกับที่เห็นในวงกลมเป๊ะ (เดิมตัดจากกลางรูปอัตโนมัติ หน้าคนหลุดกรอบ)
 */
export function AvatarCropper({ file, onCancel, onDone }: { file: File | null; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  return (
    <Sheet open={Boolean(file)} onOpenChange={(v) => !v && onCancel()}>
      <SheetContent>
        <SheetTitle>จัดรูปโปรไฟล์</SheetTitle>
        <SheetDescription>ลากรูปให้อยู่ในวงกลม และเลื่อนแถบเพื่อซูม · ที่เห็นในวงกลมคือรูปที่จะแสดง</SheetDescription>
        {/* key = ไฟล์ที่เลือก → เลือกรูปใหม่ ค่าซูม/ตำแหน่งเริ่มใหม่ */}
        {file ? <CropBody key={`${file.name}-${file.size}-${file.lastModified}`} file={file} onCancel={onCancel} onDone={onDone} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function CropBody({ file, onCancel, onDone }: { file: File; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  const [url, setUrl] = useState<string>();
  const [size, setSize] = useState<{ w: number; h: number }>();
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number } | null>(null); // null = กึ่งกลาง
  const imgRef = useRef<HTMLImageElement>(null);
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);

  // อ่านไฟล์เป็น data URL (ไม่ใช้ blob URL: โหมด dev ของ React เรียก cleanup แล้วยกเลิก blob ก่อนรูปโหลด)
  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setUrl(String(reader.result));
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);

  // ซูม 1 เท่า = รูปครอบเต็มวงกลมพอดี (cover)
  const base = size ? STAGE / Math.min(size.w, size.h) : 1;
  const scale = base * zoom;
  const clamp = (x: number, y: number, s: number) =>
    size ? { x: Math.min(0, Math.max(STAGE - size.w * s, x)), y: Math.min(0, Math.max(STAGE - size.h * s, y)) } : { x, y };
  // มุมซ้ายบนของรูปในกรอบ (px)
  const pos = size ? (offset ? clamp(offset.x, offset.y, scale) : { x: (STAGE - size.w * scale) / 2, y: (STAGE - size.h * scale) / 2 }) : { x: 0, y: 0 };

  const changeZoom = (next: number) => {
    if (!size) return;
    const z = Math.min(MAX_ZOOM, Math.max(1, next));
    const ns = base * z;
    // ซูมรอบจุดกึ่งกลางกรอบ
    const cx = (STAGE / 2 - pos.x) / scale;
    const cy = (STAGE / 2 - pos.y) / scale;
    setZoom(z);
    setOffset(clamp(STAGE / 2 - cx * ns, STAGE / 2 - cy * ns, ns));
  };

  const save = () => {
    const img = imgRef.current;
    if (!img || !size) return;
    const canvas = document.createElement("canvas");
    canvas.width = OUT;
    canvas.height = OUT;
    const sw = STAGE / scale;
    canvas.getContext("2d")?.drawImage(img, -pos.x / scale, -pos.y / scale, sw, sw, 0, 0, OUT, OUT);
    onDone(canvas.toDataURL("image/jpeg", 0.85));
  };

  return (
    <>
      <div className="flex flex-col items-center gap-4 py-4">
        <div
          role="img"
          aria-label="ตัวอย่างรูปโปรไฟล์ ลากเพื่อเลื่อนรูป"
          tabIndex={0}
          className="relative touch-none select-none overflow-hidden rounded-full bg-cream-deep ring-4 ring-white outline-none focus-visible:ring-orange-500/40"
          style={{ width: STAGE, height: STAGE, cursor: "grab" }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { px: e.clientX, py: e.clientY, ox: pos.x, oy: pos.y };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (d) setOffset(clamp(d.ox + e.clientX - d.px, d.oy + e.clientY - d.py, scale));
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = 12;
            const dx = e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
            const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
            if (dx || dy) {
              e.preventDefault();
              setOffset(clamp(pos.x + dx, pos.y + dy, scale));
            }
          }}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- ตัวอย่างรูปที่ผู้ใช้เลือก (data URL ในเครื่อง)
            <img
              ref={imgRef}
              src={url}
              alt=""
              draggable={false}
              onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              className="absolute left-0 top-0 max-w-none"
              style={size ? { width: size.w * scale, height: size.h * scale, transform: `translate(${pos.x}px, ${pos.y}px)` } : { opacity: 0 }}
            />
          ) : null}
        </div>
        <div className="flex w-full max-w-[280px] items-center gap-3">
          <Minus className="size-4 shrink-0 text-ink-muted" aria-hidden />
          <input type="range" aria-label="ซูมรูป" min={1} max={MAX_ZOOM} step={0.01} value={zoom} onChange={(e) => changeZoom(Number(e.target.value))} className="h-2 flex-1 accent-orange-500" />
          <Plus className="size-4 shrink-0 text-ink-muted" aria-hidden />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          ยกเลิก
        </Button>
        <Button type="button" onClick={save} disabled={!size}>
          ใช้รูปนี้
        </Button>
      </div>
    </>
  );
}
