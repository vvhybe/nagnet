import { useState } from "react";
import { APP } from "./app";
import { judge, type Judgment } from "./court/judge";
import { measure, type Measures } from "./court/measure";
import { Frame } from "./frame/Frame";
import type { Evidence } from "./witness/evidence";
import { stakeout, WATCH_MS, type Sighting } from "./witness/stakeout";
import { chargeText, clockText, noteText, usesText, VERDICT } from "./words";

type Case =
  | { step: "start" }
  | { step: "watch"; at: number | null } // null: still calling the relay
  | { step: "verdict"; m: Measures; j: Judgment };

/** The evidence of a watch that broke off: a mistrial. */
const NOTHING: Evidence = { packets: null, beats: [], stalls: [], pauses: [], quiet: [], load: null, ended: 0 };

const BUTTON = "rounded-md border border-edge px-4 py-2 text-base hover:border-fg";

export function App() {
  const [now, setNow] = useState<Case>({ step: "start" });
  const [notes, setNotes] = useState<Sighting[]>([]);
  const [heavy, setHeavy] = useState(true);

  async function watch(heavy: boolean) {
    setHeavy(heavy);
    setNotes([]);
    setNow({ step: "watch", at: null });
    const evidence = await stakeout({
      heavy,
      onSighting: (s) => setNotes((all) => [...all, s]),
      onTime: (at) => setNow({ step: "watch", at }),
    }).catch((e: unknown) => {
      console.error(e);
      return NOTHING;
    });
    const m = measure(evidence);
    setNow({ step: "verdict", m, j: judge(m) });
  }

  return (
    <Frame app={APP}>
      <div className="flex flex-col items-center gap-4 text-center">
        {now.step === "start" && (
          <>
            <h2 className="text-2xl font-semibold">Is your wifi guilty?</h2>
            <button type="button" className={BUTTON} onClick={() => void watch(true)}>
              Watch my wifi
            </button>
            <p className="text-dim">Takes a minute. Uses up to 100 MB.</p>
            <p className="text-dim">
              On mobile data?{" "}
              <button type="button" className="underline underline-offset-2" onClick={() => void watch(false)}>
                Skip the heavy download
              </button>
            </p>
          </>
        )}

        {now.step === "watch" && (
          <>
            <h2 className="text-2xl font-semibold">Watching your wifi</h2>
            <p>{now.at === null ? "Getting ready" : `${Math.floor(now.at / 1000)} of ${WATCH_MS / 1000} seconds`}</p>
          </>
        )}

        {now.step === "verdict" && <Verdict m={now.m} j={now.j} again={() => void watch(heavy)} />}

        <ul aria-label="Notes" aria-live="polite" className="text-left text-dim tabular-nums">
          {now.step !== "start" &&
            notes.map((s, i) => (
              <li key={i}>
                {clockText(s.at)} {noteText(s)}
              </li>
            ))}
        </ul>
      </div>
    </Frame>
  );
}

function Verdict({ m, j, again }: { m: Measures; j: Judgment; again: () => void }) {
  return (
    <>
      <h2 className="text-2xl font-semibold">{VERDICT[j.verdict]}</h2>
      {j.verdict === "mistrial" ? (
        <p>Nothing answered, so there is nothing to judge.</p>
      ) : (
        <>
          <ul aria-label="Charges">
            {j.charges.map(({ crime }) => (
              <li key={crime}>{chargeText(crime, m)}</li>
            ))}
          </ul>
          <ul aria-label="What it is good for">
            {usesText(j).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
          {m.mbps !== null && <p>Speed: about {m.mbps < 10 ? m.mbps.toFixed(1) : m.mbps.toFixed(0)} Mbps</p>}
        </>
      )}
      <button type="button" className={BUTTON} onClick={again}>
        Try again
      </button>
    </>
  );
}
