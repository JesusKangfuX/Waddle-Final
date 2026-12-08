import { Backpack, BookOpen, CreditCard, CupSoda, KeyRound, Package, Smartphone, type LucideIcon } from "lucide-react";
import type { LostFoundPost } from "@/lib/data/types";

export const LF_CATEGORIES: { key: LostFoundPost["category"]; label: string; icon: LucideIcon; valuable: boolean; emoji: string }[] = [
  { key: "card", label: "บัตร/เอกสาร", icon: CreditCard, valuable: true, emoji: "🪪" },
  { key: "electronics", label: "อิเล็กทรอนิกส์", icon: Smartphone, valuable: true, emoji: "📱" },
  { key: "bag", label: "กระเป๋า", icon: Backpack, valuable: true, emoji: "🎒" },
  { key: "key", label: "กุญแจ", icon: KeyRound, valuable: false, emoji: "🔑" },
  { key: "bottle", label: "กระบอกน้ำ", icon: CupSoda, valuable: false, emoji: "🥤" },
  { key: "book", label: "หนังสือ", icon: BookOpen, valuable: false, emoji: "📕" },
  { key: "other", label: "อื่น ๆ", icon: Package, valuable: false, emoji: "📦" },
];

export function lfCategory(key: LostFoundPost["category"]) {
  return LF_CATEGORIES.find((c) => c.key === key) ?? LF_CATEGORIES[LF_CATEGORIES.length - 1];
}
