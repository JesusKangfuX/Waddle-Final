import type { Metadata } from "next";
import { DesignSystemScreen } from "./design-system-screen";

export const metadata: Metadata = { title: "Design system" };

export default function Page() {
  return <DesignSystemScreen />;
}
