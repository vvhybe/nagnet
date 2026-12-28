import type { Session } from "../session";
import { lasted } from "../watch/line";
import { clock, day, mbps, ms, Sign, WEIGHTS } from "./bits";

/** What the watch and the tests have left behind. */
export function Watch({ s }: { s: Session }) {
  const { runs, outages } = s.history;
  const past = [
    ...runs.map((run) => ({ at: run.at, run, out: null })),
    ...outages.map((out) => ({ at: out.from, run: null, out })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 8);
  return (
    <>
      <p className="text-dim">
        {s.outage
          ? `Down for ${lasted(Math.max(0, (s.beats.at(-1)?.sent ?? s.outage.from) - s.outage.from))}. It keeps looking.`
          : s.watchingSince
            ? `One tiny question a second since ${clock(s.watchingSince)}. When the line goes silent, a case opens by itself.`
            : "Starting."}
      </p>
      {past.length > 0 && (
        <table className="mt-5 w-full text-left">
          <thead className="readout text-dim">
            <tr>
              <th className="pb-3 font-normal">when</th>
              <th className="pb-3 text-right font-normal">download</th>
              <th className="pb-3 text-right font-normal">upload</th>
              <th className="pb-3 text-right font-normal">latency</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge border-t border-edge">
            {past.map(({ at, run, out }) => (
              <tr key={`${at}${!!out}`}>
                <td className="py-2.5 pr-3 whitespace-nowrap">{day(at)}</td>
                {run ? (
                  <>
                    <td className="py-2.5 text-right readout">{mbps(run.down)} Mbps</td>
                    <td className="py-2.5 text-right readout">{mbps(run.up)} Mbps</td>
                    <td className="py-2.5 text-right readout">{ms(run.idle)} ms</td>
                  </>
                ) : (
                  <td colSpan={3} className="py-2.5">
                    <span className="flex items-start justify-end gap-2 text-right">
                      <Sign mark={{ ...WEIGHTS.bad, word: "Outage" }} size={18} />
                      <span>
                        {out!.title}, for {lasted((out!.to ?? out!.from) - out!.from)}
                      </span>
                    </span>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
