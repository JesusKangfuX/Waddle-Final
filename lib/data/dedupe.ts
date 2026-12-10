/**
 * รวมคำขอซ้ำที่เกิด "ในจังหวะเดียวกัน" ให้เหลือครั้งเดียว
 *
 * ตอนเปิดหน้า หลายคอมโพเนนต์ขอข้อมูลชุดเดียวกัน (me, session, คนที่บล็อก …) พร้อมกัน
 * และเมื่อข้อมูลเปลี่ยน (emitChange) ทุกหน้าจอดึงใหม่ในลูปเดียวกัน → คำขอเดิมยิงซ้ำหลายรอบ
 * จังหวะ (turn) = โค้ดที่รันต่อเนื่องจนกว่าจะถึง microtask ถัดไป · คำขอที่เริ่มในจังหวะก่อนหน้าไม่ถูกนำกลับมาใช้
 * จึงยังได้ข้อมูลใหม่เสมอหลังมีการเปลี่ยนแปลง
 */
let turn = 0;
let bumpScheduled = false;

function currentTurn(): number {
  if (!bumpScheduled) {
    bumpScheduled = true;
    queueMicrotask(() => {
      bumpScheduled = false;
      turn += 1;
    });
  }
  return turn;
}

const inflight = new Map<string, { turn: number; p: Promise<unknown> }>();

export function sameTurn<T>(key: string, fetch: () => Promise<T>): Promise<T> {
  const t = currentTurn();
  const hit = inflight.get(key);
  if (hit && hit.turn === t) return hit.p as Promise<T>;
  const p = fetch();
  inflight.set(key, { turn: t, p });
  p.then(
    () => inflight.get(key)?.p === p && inflight.delete(key),
    () => inflight.get(key)?.p === p && inflight.delete(key),
  );
  return p;
}
