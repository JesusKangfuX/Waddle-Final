/**
 * เลื่อนแนวนอนแบบนุ่มด้วยตัวเอง (requestAnimationFrame + ease-in-out)
 * ไม่พึ่ง scrollTo({ behavior: "smooth" }) ของเบราว์เซอร์ ซึ่งกลายเป็นกระโดดทันที
 * บนเครื่องที่ปิดเอฟเฟกต์ภาพเคลื่อนไหว — ปิด scroll-snap ระหว่างเลื่อนแล้วคืนค่าเมื่อจบ
 */
const running = new WeakMap<HTMLElement, number>();

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function smoothScrollX(el: HTMLElement, left: number, duration = 900) {
  const prev = running.get(el);
  if (prev) cancelAnimationFrame(prev);
  const start = el.scrollLeft;
  const target = Math.max(0, Math.min(left, el.scrollWidth - el.clientWidth));
  const distance = target - start;
  if (Math.abs(distance) < 1) return;
  const snap = el.style.scrollSnapType;
  el.style.scrollSnapType = "none";
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / duration);
    el.scrollLeft = start + distance * easeInOutCubic(t);
    if (t < 1) {
      running.set(el, requestAnimationFrame(step));
    } else {
      running.delete(el);
      el.style.scrollSnapType = snap;
    }
  };
  running.set(el, requestAnimationFrame(step));
}

/** เลื่อนให้ลูกตัวที่ i อยู่กลางกล่อง */
export function smoothCenterChild(el: HTMLElement, i: number, duration?: number) {
  const child = el.children[i] as HTMLElement | undefined;
  if (child) smoothScrollX(el, child.offsetLeft - (el.clientWidth - child.offsetWidth) / 2, duration);
}
