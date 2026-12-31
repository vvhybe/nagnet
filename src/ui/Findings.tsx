import { Plus } from "@phosphor-icons/react";
import type { Finding } from "../detective/deduce";
import type { Quality, Score } from "../detective/quality";
import { jab } from "../detective/tongue";
import { cx, Empty, Sign, SURE, WEIGHTS } from "./bits";

export function Findings({
  findings,
  busy,
  ran,
  show,
}: {
  findings: Finding[];
  busy: boolean;
  ran: boolean;
  show: (text: string) => string;
}) {
  if (!findings.length)
    return (
      <Empty>
        {busy
          ? "Gathering clues."
          : ran
            ? "Nothing suspicious. Every clue that could be gathered fits a healthy line."
            : "Investigate, and what the clues mean together shows here."}
      </Empty>
    );
  return (
    <ul className="divide-y divide-edge border-t border-edge">
      {findings.map((f) => (
        <li key={f.id}>
          <details className="group">
            <summary className="flex items-start gap-3.5 py-4">
              <span className="pt-0.5">
                <Sign mark={WEIGHTS[f.weight]} size={22} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-medium" data-finding>
                  {f.title}
                </span>
                <span className="mt-0.5 block max-w-[70ch] text-dim">{f.detail}</span>
                {f.fix && (
                  <span className="mt-2 block max-w-[70ch]">
                    <span className="font-semibold">Try this: </span>
                    {f.fix}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-2.5 pt-1 readout text-dim group-hover:text-fg">
                <span className="max-sm:sr-only">{SURE[f.confidence]}</span>
                <Plus
                  size={16}
                  weight="bold"
                  className="transition-transform duration-200 ease-snap group-open:rotate-45"
                  aria-hidden
                />
                <span className="sr-only">. Show the evidence</span>
              </span>
            </summary>
            <div className="pb-5 pl-9 text-dim">
              <p className="text-fg">How it knows, and how sure it is ({SURE[f.confidence]}):</p>
              <ul className="mt-2 space-y-1">
                {f.because.map((b) => (
                  <li key={b}>{show(b)}</li>
                ))}
              </ul>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}

const COLOURS: Record<Score, string> = {
  1: "text-alarm",
  2: "text-alert",
  3: "text-warning",
  4: "text-ok",
  5: "text-ok",
};

export function Uses({ all, kind }: { all: Quality[] | null; kind: boolean }) {
  if (!all) return <Empty>Streaming, gaming and calls are graded once the line is measured.</Empty>;
  return (
    <ul className="space-y-5 border-t border-edge pt-5">
      {all.map(({ use, score, word, held, checks }) => (
        <li key={use}>
          <div className="flex items-baseline justify-between gap-4">
            <span className="font-medium">{use}</span>
            <span className={cx("readout", COLOURS[score])}>{word.toLowerCase()}</span>
          </div>
          <div className={cx("mt-2.5 flex gap-1", COLOURS[score])} role="img" aria-label={`${score} of 5`}>
            {[1, 2, 3, 4, 5].map((i) => (
              <span key={i} className={cx("h-2 flex-1 rounded-xs", i <= score ? "bg-current lit" : "bg-edge")} />
            ))}
          </div>
          {!kind && <p className="mt-2.5">{jab(use, score)}</p>}
          <details className="group mt-1.5 text-sm">
            <summary className="flex items-center justify-between gap-3 py-1 text-dim hover:text-fg">
              {score === 5 ? "Nothing holds it back" : `Held back by ${held}`}
              <Plus
                size={14}
                weight="bold"
                className="shrink-0 transition-transform duration-200 ease-snap group-open:rotate-45"
                aria-hidden
              />
              <span className="sr-only">Show everything that counts</span>
            </summary>
            <dl className="mt-1 mb-2">
              {checks.map((c) => (
                <div key={c.name} className="flex items-baseline justify-between gap-4 py-1">
                  <dt className="text-dim">{c.name}</dt>
                  <dd className={cx("text-right readout", c.score ? COLOURS[c.score] : "text-dim")}>{c.says}</dd>
                </div>
              ))}
            </dl>
          </details>
        </li>
      ))}
    </ul>
  );
}
