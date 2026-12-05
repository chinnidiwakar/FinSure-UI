import logoUrl from "@/assets/finsure-logo.png";
import { cn } from "@/lib/cn";

/**
 * The FinSure mark (falcon). One component so the rail, login screen, loading
 * state and favicon all stay identical.
 *
 * The artwork is a dark navy faceted bird on a genuinely transparent PNG, so on
 * the near-black dark canvas it can sit bare — the light facets carry the shape
 * and a white plate would read as a mismatched sticker. On light surfaces the
 * navy would otherwise merge with the page, so a soft plate gives it an edge.
 * `plate={false}` always renders bare artwork for backgrounds that already
 * contrast with it.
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
        // Light: a soft plate with a hairline so the navy facets read as an icon.
        // Dark: no plate at all — let the transparent mark sit on the canvas.
        "bg-white ring-1 ring-inset ring-black/[0.06]",
        "dark:bg-transparent dark:ring-0",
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
