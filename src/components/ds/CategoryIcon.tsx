import type { LucideIcon } from "lucide-react";
import { categoryMeta } from "@/lib/categories";
import { cn } from "@/lib/cn";

/**
 * A category's visual identity in one glyph: its outline icon tinted with its own
 * hue on a whisper-soft wash of the same colour. Sized for dense table rows by
 * default (`sm`) and dialed up wherever a list needs more presence (`md`).
 *
 * Replaces the bare colour dots that used to stand in for categories — an icon
 * names the thing, the tint keeps the system coherent.
 */
export function CategoryIcon({
  category,
  size = "sm",
  className,
}: {
  category: string | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { icon, color } = categoryMeta(category);
  const Icon: LucideIcon = icon;

  const box =
    size === "lg" ? "w-9 h-9 rounded-xl" : size === "md" ? "w-7 h-7 rounded-lg" : "w-6 h-6 rounded-md";
  const glyph = size === "lg" ? "w-[18px] h-[18px]" : size === "md" ? "w-4 h-4" : "w-3.5 h-3.5";

  return (
    <span
      className={cn("inline-flex items-center justify-center shrink-0", box, className)}
      style={{ backgroundColor: `${color}18`, color }}
      aria-hidden="true"
    >
      <Icon className={glyph} strokeWidth={2} />
    </span>
  );
}
