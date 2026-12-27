import type { Judgment, Level } from "../court/judge";
import type { Measures } from "../court/measure";

function Badge({ level }: { level: Level }) {
  const styles =
    level === "hopeless"
      ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
      : level === "risky"
        ? "bg-amber-500/10 text-amber-400 border-amber-500/30"
        : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30";

  const label = level === "hopeless"
    ? "Poor / High Impact"
    : level === "risky"
      ? "Noticeable Lag"
      : "Flawless";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles}`}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function ImpactCards({ j, m }: { j: Judgment; m: Measures }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 w-full">
      {/* Gaming */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎮</span>
            <h3 className="font-semibold">Online Gaming</h3>
          </div>
          <Badge level={j.gaming} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.gaming === "fine"
            ? "Pings are rock solid. Competitive matches will feel responsive."
            : j.gaming === "risky"
              ? "Occasional ping spikes or packet drops may cause rubber-banding."
              : "High jitter or packet loss makes twitch games frustrating."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Latency Jumps</span>
          <span className="font-medium text-fg">{m.ambushes} detected</span>
        </div>
      </div>

      {/* Video Calls */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">📹</span>
            <h3 className="font-semibold">Video & Voice Calls</h3>
          </div>
          <Badge level={j.calls} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.calls === "fine"
            ? "Crystal clear audio and smooth HD video without stutter."
            : j.calls === "risky"
              ? "You may experience brief audio dropouts or pixelation."
              : "Frequent freezes or packet loss will disrupt meetings."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Jitter Variance</span>
          <span className="font-medium text-fg">{m.jitter !== null ? `${Math.round(m.jitter)} ms` : "—"}</span>
        </div>
      </div>

      {/* Streaming */}
      <div className="flex flex-col rounded-xl border border-edge bg-bg/60 p-5 text-left backdrop-blur-md">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-lg">🎬</span>
            <h3 className="font-semibold">4K Video Streaming</h3>
          </div>
          <Badge level={j.movies} />
        </div>
        <p className="text-xs text-dim mb-4">
          {j.movies === "fine"
            ? "Instant playback with zero buffering even on demanding 4K HDR streams."
            : j.movies === "risky"
              ? "1080p will stream fine, but 4K might experience initial buffering."
              : "Bandwidth or download stability is too restricted for smooth video."}
        </p>
        <div className="mt-auto pt-3 border-t border-edge/60 flex justify-between text-xs text-dim">
          <span>Download Capacity</span>
          <span className="font-medium text-fg">{m.mbps !== null ? `${m.mbps.toFixed(0)} Mbps` : "—"}</span>
        </div>
      </div>
    </div>
  );
}