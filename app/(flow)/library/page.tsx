import type { Metadata } from "next";
import { LibraryScreen } from "@/features/library/library-screen";

export const metadata: Metadata = { title: "จองที่นั่งห้องสมุด" };

export default function Page() {
  return <LibraryScreen />;
}
