"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { data } from "@/lib/data/active";
import { toast } from "@/lib/toast";
import { onI18nReady } from "@/lib/i18n/dom";
import { sameTurn } from "@/lib/data/dedupe";

/**
 * useQuery — ดึงข้อมูลผ่าน data source แล้วดึงใหม่อัตโนมัติเมื่อข้อมูลเปลี่ยน (subscribe)
 * แคชตาม key เพื่อให้การย้อนกลับหน้าแสดงทันที
 * เรนเดอร์แรก (ทั้ง server และ hydrate) เป็นสถานะ loading เสมอ จึงไม่มี hydration mismatch
 */
const cache = new Map<string, unknown>();

/**
 * B-29: query ที่อ่านแต่ข้อมูลแค็ตตาล็อก (ร้าน เมนู ประกาศ ผู้ใช้ จุดรับ ผลค้นหา) ไม่ได้อยู่ในตาราง Realtime
 * → เหตุการณ์ Realtime จากคนอื่นไม่ต้องทำให้โหลดใหม่ (เดิมหน้าค้นหาโหลดเมนู ~1,000 รายการซ้ำทุกเหตุการณ์ในมอ)
 * การเขียนของเราเองยังโหลดใหม่ทุก query เหมือนเดิม
 */
const CATALOG_KEY = /^(search|menu|stores|store:|store-reviews|pickup-points|listings|listing:|users|user:|lostfound|activities|activity:|favorite)/;

type QueryState<T> = { key: string; data: T | undefined; error: Error | null; loading: boolean };

export function useQuery<T>(key: string | null, fetcher: () => Promise<T>) {
  const [state, setState] = useState<QueryState<T>>({ key: key ?? "", data: undefined, error: null, loading: key !== null });
  const run = useEffectEvent(() => fetcher());

  useEffect(() => {
    if (key === null) return;
    let alive = true;
    // ใช้เฉพาะผลของคำขอล่าสุด: คำขอที่เริ่มก่อน (เช่น ก่อนการเขียนเสร็จ) แต่ตอบกลับทีหลัง ต้องไม่ทับข้อมูลใหม่
    // เดิมหน้าแชท/หน้างานบางครั้งค้างข้อมูลเก่าจนกว่าจะรีเฟรช (D-128)
    let seq = 0;
    const load = () => {
      const mine = ++seq;
      // หลายคอมโพเนนต์ใช้ key เดียวกันในจังหวะเดียวกัน → ยิงคำขอครั้งเดียวแล้วแบ่งผลกัน
      sameTurn(`q:${key}`, () => run())
        .then((value) => {
          if (mine !== seq) return;
          cache.set(key, value);
          if (alive) setState({ key, data: value, error: null, loading: false });
        })
        .catch((error: unknown) => {
          if (mine !== seq) return;
          if (alive) setState({ key, data: undefined, error: error instanceof Error ? error : new Error(String(error)), loading: false });
        });
    };
    load();
    const unsubscribe = data.subscribe(((remote?: boolean) => {
      if (remote && CATALOG_KEY.test(key)) return;
      load();
    }) as () => void);
    // โหมดภาษาอังกฤษ: พจนานุกรมโหลดเสร็จ → ดึงใหม่ (ผลค้นหาด้วยคำอังกฤษ) · D-110
    const offI18n = onI18nReady(load);
    return () => {
      alive = false;
      unsubscribe();
      offI18n();
    };
  }, [key]);

  // ใช้แคชระหว่างรอผลของ key ใหม่ (ย้อนกลับหน้า/เปลี่ยนตัวกรอง)
  if (key !== null && state.key !== key) {
    const cached = cache.get(key) as T | undefined;
    return { data: cached, error: null, loading: cached === undefined };
  }
  return { data: state.data, error: state.error, loading: state.loading };
}

/**
 * เรียก mutation พร้อมสถานะ pending/error
 * คืน { ok, value } เสมอ และแสดง toast ข้อผิดพลาดให้อัตโนมัติ
 */
export type MutationResult<R> = { ok: true; value: R } | { ok: false; error: string };

/** หลังทำสำเร็จ กันกดซ้ำด้วยค่าเดิมอีกช่วงสั้น ๆ ระหว่างรอปิดหน้าต่าง/เปลี่ยนหน้า (B-74) */
const REPEAT_GUARD_MS = 1500;

export function useMutation<A extends unknown[], R>(fn: (...args: A) => Promise<R>) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // กันดับเบิลคลิก: คำสั่งเดียวกันด้วยค่าเดียวกันที่ยังทำอยู่ หรือเพิ่งสำเร็จ → ไม่ยิงซ้ำ (ปุ่ม disabled ตาม pending ไม่ทันคลิกที่สอง)
  const inFlight = useRef(new Map<string, number>());
  const mutate = useCallback(
    async (...args: A): Promise<MutationResult<R>> => {
      let key = "";
      try {
        key = JSON.stringify(args) ?? "";
      } catch {
        /* ค่าที่แปลงเป็นข้อความไม่ได้ → ใช้ key ว่าง (ยังกันระหว่างทำอยู่ได้) */
      }
      const until = inFlight.current.get(key);
      if (until !== undefined && until > Date.now()) return { ok: false, error: "" };
      inFlight.current.set(key, Number.POSITIVE_INFINITY);
      setPending(true);
      setError(null);
      try {
        const value = await fn(...args);
        inFlight.current.set(key, Date.now() + REPEAT_GUARD_MS);
        return { ok: true, value };
      } catch (e) {
        inFlight.current.delete(key);
        const message = e instanceof Error ? e.message : "เกิดข้อผิดพลาด ลองอีกครั้ง";
        setError(message);
        toast(message, "error");
        return { ok: false, error: message };
      } finally {
        setPending(false);
      }
    },
    [fn],
  );
  return { mutate, pending, error };
}
