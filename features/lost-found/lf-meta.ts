import { Backpack, BookOpen, CreditCard, CupSoda, KeyRound, Package, Smartphone, type LucideIcon } from "lucide-react";
import type { LostFoundPost } from "@/lib/data/types";

export const LF_CATEGORIES: { key: LostFoundPost["category"]; label: string; icon: LucideIcon; valuable: boolean }[] = [
  { key: "card", label: "บัตร/เอกสาร", icon: CreditCard, valuable: true },
  { key: "electronics", label: "อิเล็กทรอนิกส์", icon: Smartphone, valuable: true },
  { key: "bag", label: "กระเป๋า", icon: Backpack, valuable: true },
  { key: "key", label: "กุญแจ", icon: KeyRound, valuable: false },
  { key: "bottle", label: "กระบอกน้ำ", icon: CupSoda, valuable: false },
  { key: "book", label: "หนังสือ", icon: BookOpen, valuable: false },
  { key: "other", label: "อื่น ๆ", icon: Package, valuable: false },
];

export function lfCategory(key: LostFoundPost["category"]) {
  return LF_CATEGORIES.find((c) => c.key === key) ?? LF_CATEGORIES[LF_CATEGORIES.length - 1];
}
