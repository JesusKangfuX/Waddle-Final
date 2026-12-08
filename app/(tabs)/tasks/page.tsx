import type { Metadata } from "next";
import { Suspense } from "react";
import { TasksScreen } from "@/features/tasks/tasks-screen";
import { PageSkeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "งานฝากของฉัน" };

export default function Page() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TasksScreen />
    </Suspense>
  );
}
