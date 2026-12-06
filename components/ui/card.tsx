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
  white: "bg-white border-line",
  cream: "bg-cream-deep border-transparent",
  orange: "bg-orange-50 border-orange-100",
  sky: "bg-sky-100 border-transparent",
  grass: "bg-grass-100 border-transparent",
  sun: "bg-sun-100 border-transparent",
  red: "bg-red-100 border-transparent",
} as const;

/** การ์ด Soft Pop: พื้นขาว ขอบบางมาก เงานุ่ม (กดแล้วยุบเล็กน้อย) */
function Card({ className, asChild, interactive, tone = "white", ...props }: CardProps) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="card"
      className={cn(
        "block rounded-2xl border text-ink",
        TONES[tone],
        tone === "white" && "shadow-card",
        interactive && "press outline-none hover:border-line-strong",
        className,
      )}
      {...props}
    />
  );
}

export { Card };
