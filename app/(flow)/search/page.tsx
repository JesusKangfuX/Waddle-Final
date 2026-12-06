import type { Metadata } from "next";
import { SearchScreen } from "@/features/home/search-screen";

export const metadata: Metadata = { title: "ค้นหา" };

export default function Page() {
  return <SearchScreen />;
}
