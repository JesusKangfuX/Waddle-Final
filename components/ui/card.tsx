import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

type CardProps = React.ComponentProps<"div"> & {
  asChild?: boolean;
  /** การ์ดที่กดได้: ยุบลงเล็กน้อยเมื่อกด */
  interactive?: boolean;
  tone?: "white" | "cream" | "orange" | "sky" | "grass" | "sun" | "red";
};

const TONES = {
  white: "bg-white border-ink/5",
  cream: "bg-cream-deep border-transparent",
  orange: "bg-orange-50 border-orange-100",
  sky: "bg-sky-100 border-transparent",
  grass: "bg-grass-100 border-transparent",
  sun: "bg-sun-100 border-transparent",
  red: "bg-red-100 border-transparent",
} as const;

/** การ์ดมินิมอล: พื้นขาว มุมมน ขอบจางมาก เงานุ่ม */
function Card({ className, asChild, interactive, tone = "white", ...props }: CardProps) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="card"
      className={cn(
        "block rounded-[22px] border text-ink",
        TONES[tone],
        tone === "white" && "shadow-soft",
        interactive && "press outline-none",
        className,
      )}
      {...props}
    />
  );
}

export { Card };
