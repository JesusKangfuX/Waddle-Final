"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";

/**
 * กฎ "หน้าหนึ่งห่านตัวเดียว" — นับห่านที่ mount อยู่ เตือนใน dev ถ้าเกิน 1
 * (หน้า /dev/goose ใส่ allowMany ได้)
 */
type Registry = { register: (allowMany: boolean) => () => void };

const GooseRegistryContext = createContext<Registry | null>(null);

export function GooseRegistryProvider({ children }: { children: React.ReactNode }) {
  const count = useRef(0);
  const register = useCallback((allowMany: boolean) => {
    count.current += 1;
    if (process.env.NODE_ENV !== "production" && !allowMany && count.current > 1) {
      console.warn(`[ModHiw] พบห่าน ${count.current} ตัวในหน้าเดียว — กฎ MASCOT.md อนุญาตหน้าละ 1 ตัว`);
    }
    return () => {
      count.current -= 1;
    };
  }, []);
  const value = useMemo(() => ({ register }), [register]);
  return <GooseRegistryContext.Provider value={value}>{children}</GooseRegistryContext.Provider>;
}

export function useGooseRegistration(allowMany = false) {
  const registry = useContext(GooseRegistryContext);
  useEffect(() => registry?.register(allowMany), [registry, allowMany]);
}
