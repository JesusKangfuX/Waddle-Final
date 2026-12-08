import { BookOpenText, Dumbbell, Tent, Trophy, Volleyball, type LucideIcon } from "lucide-react";
import type { ActivityCategory, Tone } from "@/lib/data/types";

export const ACTIVITY_CATEGORIES: { key: ActivityCategory; label: string; icon: LucideIcon; tone: Tone; emoji: string }[] = [
  { key: "camp", label: "ค่าย", icon: Tent, tone: "grass", emoji: "⛺" },
  { key: "competition", label: "แข่งขัน", icon: Trophy, tone: "sun", emoji: "🏆" },
  { key: "sport", label: "กีฬา", icon: Volleyball, tone: "orange", emoji: "🏐" },
  { key: "exercise", label: "ออกกำลังกาย", icon: Dumbbell, tone: "red", emoji: "🏋️" },
  { key: "study_buddy", label: "บัดดี้อ่านหนังสือ", icon: BookOpenText, tone: "sky", emoji: "📖" },
];

export function activityCategory(key: ActivityCategory) {
  return ACTIVITY_CATEGORIES.find((c) => c.key === key) ?? ACTIVITY_CATEGORIES[0];
}
