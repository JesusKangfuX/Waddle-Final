import { cn } from "@/lib/utils";

/** เหรียญ Waddle: วงกลมสีทองมีตัว W */
export function Coin({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid size-5 shrink-0 place-items-center rounded-full bg-gradient-to-br from-sun-300 to-orange-500 text-[11px] font-extrabold leading-none text-white shadow-[inset_0_0_0_2px_rgb(255_255_255_/_0.55)]",
        className,
      )}
    >
      W
    </span>
  );
}
