import { MobileFrame } from "@/components/ui/mobile-frame";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <MobileFrame>
      <main id="main" className="app-content">{children}</main>
    </MobileFrame>
  );
}
