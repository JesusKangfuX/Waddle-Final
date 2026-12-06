"use client";

import { useSyncExternalStore } from "react";

/** การตั้งค่าเฉพาะเครื่อง (ไม่ผ่าน lib/data เพราะไม่ใช่ข้อมูลบริการ) */
export type Prefs = {
  reduceMotion: boolean;
};

const KEY = "modhiw-prefs-v1";
const DEFAULT_PREFS: Prefs = { reduceMotion: false };

let current: Prefs = DEFAULT_PREFS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) current = { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) };
  } catch {
    current = DEFAULT_PREFS;
  }
}

export function getPrefs(): Prefs {
  load();
  return current;
}

export function setPrefs(patch: Partial<Prefs>) {
  current = { ...getPrefs(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* โหมดส่วนตัวอาจเขียนไม่ได้ — ใช้ค่าในหน่วยความจำต่อ */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs, () => DEFAULT_PREFS);
}
