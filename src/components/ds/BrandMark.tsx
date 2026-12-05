import logoUrl from "@/assets/finsure-logo.png";
import { cn } from "@/lib/cn";

/**
 * The FinSure mark (falcon). One component so the rail, login screen, loading
 * state and favicon all stay identical.
 *
 * The artwork is a dark navy faceted bird on transparent, so on dark surfaces
 * it sits on a soft light plate to stay legible; on light surfaces the plate
 * recedes to a hairline. `plate={false}` renders the bare artwork for places
 * where the background is already light.
 */
export function BrandMark({
  size = 36,
  className,
  plate = true,
}: {
  size?: number;
  className?: string;
  plate?: boolean;
}) {
  const img = (
    <img
      src={logoUrl}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      draggable={false}
      className="h-full w-full object-contain select-none"
      style={{ padding: Math.round(size * 0.05) }}
    />
  );

  if (!plate) {
    return (
      <div className={cn("shrink-0", className)} style={{ width: size, height: size }}>
        {img}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "shrink-0 overflow-hidden",
        // Light: white plate with a hairline. Dark: a slightly lifted plate so
        // the navy facets keep their edge instead of sinking into the canvas.
        "bg-white ring-1 ring-inset ring-black/[0.06]",
        "dark:bg-white/[0.94] dark:ring-white/[0.10]",
        className
      )}
      style={{
        width: size,
        height: size,
        // Scale the corner radius with the mark so it reads as an icon, not a tile.
        borderRadius: Math.round(size * 0.26),
      }}
    >
      {img}
    </div>
  );
}

