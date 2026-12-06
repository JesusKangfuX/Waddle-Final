import type { Metadata } from "next";
import { NotificationsScreen } from "@/features/notifications/notifications-screen";

export const metadata: Metadata = { title: "แจ้งเตือน" };

export default function Page() {
  return <NotificationsScreen />;
}
