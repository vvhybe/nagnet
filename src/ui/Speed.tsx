import type { ReactNode } from "react";
import { numbers } from "../detective/quality";
import type { Session } from "../session";
import { cx, day, mbps, ms, PANEL } from "./bits";
import { Hint, Live } from "./controls";
import { Delays } from "./Delays";
import { FlowChart } from "./FlowChart";
import { Num } from "./Num";

/** Three readings, and how each came about. */
export function Speed({ s }: { s: Session }) {
  const n = numbers(s.case);
  const speed = s.case.speed;
  const testing = s.step === "idle" || s.step === "down" || s.step === "up";
  const span = s.light ? 5000 : 8000;
  const last = !speed && !testing ? s.history.runs.at(-1) : undefined;
  const delays =
    testing || !speed
      ? s.live.delays
      : { idle: speed.idle, down: speed.down?.delays ?? [], up: speed.up?.delays ?? [] };

  const side = (way: "down" | "up") => {
    const name = way === "down" ? "Download" : "Upload";
    const measured = speed?.[way];
    const live = s.live[way].at(-1)?.mbps ?? null;
    return (
      <Dial
        name={name}
        live={s.step === way}
        value={testing ? live : n[way]}
        decimals="speed"
        unit={!testing && measured?.atLeast ? "Mbps or more" : "Mbps"}
        last={last && `${mbps(last[way])} Mbps`}
        at={last?.at}
      >
        <FlowChart
          name={name}
          span={span}
          held={testing ? null : n[way]}
          points={testing || !measured ? s.live[way] : measured.series}
        />
      </Dial>
    );
  };

  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-3">
        {side("down")}
        {side("up")}
        <Dial
          name="Latency"
          live={s.step === "idle"}
          value={testing ? (s.live.delays.idle.at(-1) ?? null) : n.idle}
          unit="ms"
          last={last && `${ms(last.idle)} ms`}
          at={last?.at}
        >
          <Delays delays={delays} />
        </Dial>
      </div>
      <dl className="mt-4 grid gap-4 sm:grid-cols-3">
        <Small name="Jitter" value={n.jitter} suffix=" ms">
          How much the delay changes from one answer to the next, with nothing else running.
        </Small>
        <Small name="Packet loss" value={n.missing === null ? null : n.missing * 100} decimals={1} suffix="%">
          Browsers hide lost packets, so these are counted through a relay server. Where none answers, nothing is
          measured.
        </Small>
        <Small name="Sent again" value={speed?.resent == null ? null : speed.resent * 100} decimals={1} suffix="%">
          Packets the test server had to repeat. A test fills the line on purpose, so several percent is ordinary.
        </Small>
      </dl>
    </div>
  );
}

function Dial({
  name,
  live,
  value,
  decimals,
  unit,
  last,
  at,
  children,
}: {
  name: string;
  live: boolean;
  value: number | null;
  decimals?: "speed";
  unit: string;
  last?: string;
  at?: number;
  children: ReactNode;
}) {
  const none = value === null;
  return (
    <section className={cx(PANEL, "min-w-0 p-5 transition-colors duration-300 sm:p-6", live && "border-signal/60!")}>
      <h2 className="flex items-center gap-2.5 font-medium">
        {name}
        {live && <Live />}
      </h2>
      <p className="mt-3 flex items-baseline gap-2.5">
        <span
          className={cx(
            "font-display text-[4.25rem] leading-none font-light tracking-[-0.045em] tabular-nums",
            none && "tracking-normal text-dim/70",
            live && "lit",
          )}
        >
          <Num value={value} none="--" decimals={decimals} live={live} />
        </span>
        <span className="readout text-dim">{unit}</span>
      </p>
      <p className="mt-1 mb-4 h-5 readout text-dim">{none && last && `${last} on ${day(at!)}`}</p>
      {children}
    </section>
  );
}

function Small({
  name,
  value,
  decimals,
  suffix,
  children,
}: {
  name: string;
  value: number | null;
  decimals?: number;
  suffix: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-edge bg-panel px-5 py-3 sm:px-6">
      <dt className="flex items-center gap-2">
        {name}
        <Hint about={name}>{children}</Hint>
      </dt>
      <dd className={cx("readout", value === null ? "text-dim" : "text-fg")}>
        <Num value={value} none="not measured" decimals={decimals} suffix={suffix} />
      </dd>
    </div>
  );
}
