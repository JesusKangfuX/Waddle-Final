import type { Metadata } from "next";
import { ActivitiesScreen } from "@/features/activities/activity-screens";

export const metadata: Metadata = { title: "หาเพื่อนทำกิจกรรม" };

export default function Page() {
  return <ActivitiesScreen />;
}
