import type { Metadata } from "next";
import { GooseGallery } from "./goose-gallery";

export const metadata: Metadata = { title: "ห่านน้อย" };

export default function Page() {
  return <GooseGallery />;
}
