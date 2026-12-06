import { cn } from "@/lib/utils";

/** หัวหน้า (ธีมมินิมอล): พื้นเรียบ ไม่มีภาพฉาก */
export function SceneHeader({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
  artClassName?: string;
  variant?: "day" | "sunset";
}) {
  return <header className={cn("relative bg-cream", className)}>{children}</header>;
}

/** แบนเนอร์การ์ด (ธีมมินิมอล): พื้นอ่อน ขอบบาง */
export function SceneBanner({
  children,
  className,
  variant = "day",
}: {
  children?: React.ReactNode;
  className?: string;
  variant?: "day" | "sunset";
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border",
        variant === "sunset" ? "border-sun-100 bg-sun-100" : "border-sky-100 bg-sky-100",
        className,
      )}
    >
      {children}
    </div>
  );
}
