import type { Metadata } from "next";
import { NewActivityScreen } from "@/features/activities/activity-screens";

export const metadata: Metadata = { title: "สร้างกิจกรรม" };

export default function Page() {
  return <NewActivityScreen />;
}
