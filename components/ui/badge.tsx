import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full font-semibold [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      tone: {
        neutral: "bg-cream-deep text-ink",
        orange: "bg-orange-100 text-orange-700",
        sky: "bg-sky-100 text-sky-700",
        grass: "bg-grass-100 text-grass-700",
        sun: "bg-sun-100 text-sun-700",
        red: "bg-red-100 text-red-700",
        ink: "bg-ink text-white",
      },
      size: {
        sm: "h-6 px-2 text-xs",
        md: "h-7 px-2.5 text-xs",
      },
      outlined: {
        true: "border border-line-strong",
        false: "",
      },
    },
    defaultVariants: { tone: "neutral", size: "md", outlined: false },
  },
);

type BadgeProps = React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>;

function Badge({ className, tone, size, outlined, ...props }: BadgeProps) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone, size, outlined }), className)} {...props} />;
}

export { Badge, badgeVariants };
export type { BadgeProps };
