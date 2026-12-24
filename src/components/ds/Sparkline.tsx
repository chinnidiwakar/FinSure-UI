import type { SparklinePoint } from "@/api/types";

export function Sparkline({
  points,
  width = 64,
  height = 20,
  className = "",
}: {
  points?: SparklinePoint[];
  width?: number;
  height?: number;
  className?: string;
}) {
  if (!points || points.length < 2) return null;
  const nums = points.map((p) => Number(p.value)).filter((n) => Number.isFinite(n));
  if (nums.length < 2) return null;

  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;
  const pad = 2;

  const coords = nums.map((n, i) => {
    const x = (i / (nums.length - 1)) * (width - pad * 2) + pad;
    const y = height - pad - ((n - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const delta = nums[nums.length - 1] - nums[0];
  const stroke = delta > 0 ? "#10b981" : delta < 0 ? "#ef4444" : "#9ca3af";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords.join(" ")}
      />
    </svg>
  );
}
