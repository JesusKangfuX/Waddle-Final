"use client";

import * as React from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return <RadioGroupPrimitive.Root data-slot="radio-group" className={cn("grid w-full gap-2", className)} {...props} />;
}

function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "relative grid aspect-square size-6 shrink-0 place-items-center rounded-full border-2 border-ink-muted bg-white outline-none data-[state=checked]:border-orange-500 after:absolute after:-inset-2.5 disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <RadioGroupPrimitive.Indicator className="block size-3 rounded-full bg-orange-500" />
    </RadioGroupPrimitive.Item>
  );
}

/** แถวตัวเลือกทั้งแถวกดได้ (label ครอบ) */
function RadioRow({
  value,
  id,
  title,
  description,
  trailing,
}: {
  value: string;
  id: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-ink/5 bg-white px-4 py-3 has-[[data-state=checked]]:border-orange-500 has-[[data-state=checked]]:bg-orange-50"
    >
      {/* ผูกชื่อ/คำอธิบายกับปุ่มตรง ๆ — เครื่องอ่านหน้าจอเคยอ่านเป็น "ปุ่มเลือก" เปล่า ๆ */}
      <RadioGroupItem value={value} id={id} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-desc` : undefined} />
      <span className="flex-1">
        <span id={`${id}-title`} className="block text-base font-semibold text-ink">
          {title}
        </span>
        {description ? (
          <span id={`${id}-desc`} className="block text-sm text-ink-muted">
            {description}
          </span>
        ) : null}
      </span>
      {trailing}
    </label>
  );
}

export { RadioGroup, RadioGroupItem, RadioRow };
