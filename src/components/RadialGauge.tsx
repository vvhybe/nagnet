export function RadialGauge({
  value,
  label,
  units,
  max = 1000,
  status = "fine",
}: {
  value: number | null;
  label: string;
  units: string;
  max?: number;
  status?: "fine" | "risky" | "hopeless";
}) {
  const radius = 60;
  const stroke = 8;
  const normalizedValue = value === null ? 0 : Math.min(value, max);
  // Semi-circle gauge: 180 degrees (half circle from bottom)
  const circumference = 2 * Math.PI * radius;
  // The progress arc covers half the circle
  const progressArc = (normalizedValue / max) * (circumference / 2);
  const strokeDashoffset = circumference - progressArc;

  const statusColor =
    status === "hopeless"
      ? "text-rose-500"
      : status === "risky"
        ? "text-amber-500"
        : "text-emerald-400";

  return (
    <div className="flex flex-col items-center rounded-xl border border-edge bg-bg/60 p-5 backdrop-blur-md transition-all hover:border-fg/40">
      <span className="text-xs font-medium uppercase tracking-wider text-dim">{label}</span>
      <div className="relative my-3 flex items-center justify-center">
        <svg width={140} height={90} viewBox="0 0 140 90" className="overflow-visible">
          {/* Background Arc - full half circle starting at 8 o'clock and going to 4 o'clock */}
          <path
            d="M 70 90 A 70 70 0 0 0 70 10"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeOpacity={0.15}
            strokeLinecap="round"
          />
          {/* Value Arc */}
          <path
            d="M 70 90 A 70 70 0 0 0 70 10"
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className={`${statusColor} transition-all duration-700 ease-out`}
          />
        </svg>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <span className="text-2xl font-bold tracking-tight">
            {value !== null ? (value < 10 ? value.toFixed(1) : Math.round(value)) : "—"}
          </span>
          <span className="text-[10px] text-dim">{units}</span>
        </div>
      </div>
    </div>
  );
}