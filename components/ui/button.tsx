import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ปุ่มมินิมอล (Premium minimal): พื้นเรียบ มุมมน เงานุ่ม กดแล้วยุบเล็กน้อย — ใช้แบบเดียวทั้งแอป
 * primary = ส้มห่าน (ตัวอักษร ink เพื่อ contrast AA), dark = น้ำเงินเข้ม
 */
const buttonVariants = cva(
  [
    "press relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap",
    "rounded-2xl border border-transparent font-semibold outline-none focus-visible:ring-4 focus-visible:ring-orange-500/30",
    "disabled:shadow-none aria-disabled:shadow-none",
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  ],
  {
    variants: {
      variant: {
        primary: "bg-orange-500 text-ink shadow-[0_10px_22px_-12px_rgb(245_146_42/0.9)] hover:bg-orange-600/90",
        dark: "bg-ink text-white hover:bg-ink-soft",
        secondary: "border-ink/10 bg-white text-ink hover:bg-cream",
        soft: "bg-orange-50 text-orange-700 hover:bg-orange-100",
        sky: "bg-sky-100 text-sky-700 hover:bg-sky-300/50",
        grass: "bg-grass-500 text-ink hover:brightness-[1.03]",
        sun: "bg-sun-400 text-ink hover:brightness-[1.03]",
        danger: "bg-red-600 text-white hover:bg-red-700",
        ghost: "bg-transparent text-ink hover:bg-ink/5 active:bg-ink/10",
        link: "h-auto bg-transparent px-0 text-orange-700 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-10 px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
        md: "h-12 px-5 text-base",
        lg: "h-14 px-6 text-base",
        icon: "size-11 rounded-full p-0",
        "icon-sm": "size-10 rounded-full p-0",
      },
    },
    compoundVariants: [{ variant: "link", size: ["sm", "md", "lg"], className: "h-auto px-0" }],
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    loading?: boolean;
  };

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? "primary"}
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {children}
        </>
      )}
    </Comp>
  );
}

type IconButtonProps = Omit<ButtonProps, "size" | "children"> & {
  "aria-label": string;
  icon: React.ReactNode;
  size?: "icon" | "icon-sm";
};

/** ปุ่มวงกลม ≥ 44px ต้องมี aria-label เสมอ */
function IconButton({ icon, variant = "ghost", size = "icon", ...props }: IconButtonProps) {
  return (
    <Button variant={variant} size={size} {...props}>
      {icon}
    </Button>
  );
}

export { Button, IconButton, buttonVariants };
export type { ButtonProps };
