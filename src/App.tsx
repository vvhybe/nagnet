import { useState } from "react";
import { APP } from "./app";
import { RadialGauge } from "./components/RadialGauge";
import { LatencyGraph } from "./components/LatencyGraph";
import { ImpactCards } from "./components/ImpactCards";
import { judge, type Judgment } from "./court/judge";
import { measure, type Measures } from "./court/measure";
import { Frame } from "./frame/Frame";
import type { Evidence } from "./witness/evidence";
import { stakeout, WATCH_MS, type Sighting } from "./witness/stakeout";
import { chargeText, noteText, VERDICT } from "./words";

type Case =
  | { step: "start" }
  | { step: "watch"; at: number | null; evidence: Evidence | null }
  | { step: "verdict"; m: Measures; j: Judgment };

const NOTHING: Evidence = { packets: null, beats: [], stalls: [], pauses: [], quiet: [], load: null, ended: 0 };

const BUTTON_PRIMARY = "rounded-xl bg-fg text-bg font-semibold px-6 py-3 text-base transition-all hover:opacity-90 active:scale-95 shadow-lg shadow-fg/10 cursor-pointer";

export function App() {
  const [now, setNow] = useState<Case>({ step: "start" });
  const [notes, setNotes] = useState<Sighting[]>([]);
  const [heavy, setHeavy] = useState(true);

  async function watch(heavy: boolean) {
    setHeavy(heavy);
    setNotes([]);
    setNow({ step: "watch", at: null, evidence: null });

    // We need to keep evidence to feed the graph
    let evidence: Evidence = NOTHING;

    await stakeout({
      heavy,
      onSighting: (s) => setNotes((all) => [...all, s]),
      onTime: (at) => setNow({ step: "watch", at, evidence }),
    }).then((e) => {
        evidence = e;
        return e;
    }).catch((e: unknown) => {
      console.error(e);
      return NOTHING;
    });

    const m = measure(evidence);
    setNow({ step: "verdict", m, j: judge(m) });
  }

  return (
    <Frame app={APP}>
      <div className="flex flex-col items-center gap-8 w-full max-w-4xl mx-auto px-4 py-4">
        {now.step === "start" && (
          <div className="text-center py-12">
            <h2 className="text-4xl font-bold tracking-tight text-fg">Is your connection ready?</h2>
            <button type="button" className={`${BUTTON_PRIMARY} mt-8`} onClick={() => void watch(true)}>Start Speed Test</button>
          </div>
        )}

        {now.step === "watch" && (
          <div className="w-full flex flex-col gap-6 py-8">
            <h2 className="text-2xl font-bold">Analyzing Network</h2>
            <LatencyGraph shots={now.evidence?.packets ?? []} />
          </div>
        )}

        {now.step === "verdict" && <Verdict m={now.m} j={now.j} again={() => void watch(heavy)} />}
      </div>
    </Frame>
  );
}

function Verdict({ m, j, again }: { m: Measures; j: Judgment; again: () => void }) {
  return (
    <div className="flex flex-col gap-8 w-full py-6">
        <div className="grid grid-cols-4 gap-4">
            <RadialGauge value={m.mbps} label="Download" units="Mbps" max={1000} />
            <RadialGauge value={m.lag} label="Latency" units="ms" max={200} />
            <RadialGauge value={m.missing ? m.missing * 100 : 0} label="Loss" units="%" max={10} />
            <RadialGauge value={m.jitter} label="Jitter" units="ms" max={100} />
        </div>
        <ImpactCards j={j} m={m} />
        <button type="button" className={BUTTON_PRIMARY} onClick={again}>Try Again</button>
    </div>
  );
}