import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * ปุ่มแบบ Soft Pop: พื้นสีเรียบ มุมมน ไม่มีขอบหนา กดแล้วยุบเล็กน้อย
 * primary = ส้มห่าน (ตัวอักษร ink เพื่อ contrast) + เงาส้มจาง ๆ ให้ดูลอย · ghost/link ไม่มีเงา
 */
const buttonVariants = cva(
  [
    "press relative inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap",
    "rounded-full border border-transparent font-semibold outline-none",
    "disabled:shadow-none aria-disabled:shadow-none",
    "disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  ],
  {
    variants: {
      variant: {
        primary: "bg-orange-500 text-ink shadow-cta hover:brightness-[1.04]",
        dark: "bg-ink text-white shadow-pop-sm hover:bg-ink-soft",
        secondary: "border-line-strong bg-white text-ink hover:bg-cream",
        soft: "bg-orange-50 text-orange-700 hover:bg-orange-100",
        sky: "bg-sky-100 text-sky-700 hover:brightness-[0.98]",
        grass: "bg-grass-500 text-ink shadow-pop-sm hover:brightness-[1.04]",
        sun: "bg-sun-400 text-ink shadow-pop-sm hover:brightness-[1.04]",
        danger: "bg-red-600 text-white shadow-pop-sm hover:bg-red-700",
        ghost: "bg-transparent text-ink hover:bg-ink/5 active:bg-ink/10",
        link: "h-auto bg-transparent px-0 text-orange-700 underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-10 px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
        md: "h-12 px-5 text-base",
        lg: "h-14 px-6 text-base",
        icon: "size-11 p-0",
        "icon-sm": "size-10 p-0",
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
