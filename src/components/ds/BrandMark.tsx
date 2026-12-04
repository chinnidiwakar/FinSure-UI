/**
 * The FinSure mark: a compact 2×2 typographic lockup ("fi / ns"). One
 * component so the rail, login screen, and loading state stay identical.
 */
export function BrandMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  const unit = size / 36;
  return (
    <div
      className={className}
      style={{ width: size, height: size }}
      aria-label="FinSure"
      role="img"
    >
      <div
        className="flex flex-col items-center justify-center rounded-[10px] bg-primary text-inverse select-none font-bold leading-none tracking-tighter"
        style={{ width: size, height: size, fontSize: Math.round(13 * unit) }}
      >
        <div className="flex items-center" style={{ gap: Math.round(2 * unit) }}>
          <span className="text-accent">f</span>
          <span className="opacity-70">i</span>
        </div>
        <div
          className="flex items-center"
          style={{ gap: Math.round(2 * unit), marginTop: -Math.round(2 * unit) }}
        >
          <span>n</span>
          <span>s</span>
        </div>
      </div>
    </div>
  );
}
