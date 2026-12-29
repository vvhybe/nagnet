import Link from "next/link";
import { ANSWERS, LINK, type Answer, type Section } from "../answers/answers";
import { cx, PANEL } from "./look"; // not from bits: its icons only work in a browser

/** The question somebody came with, and its answer in a breath. */
export function Ask({ a }: { a: Answer }) {
  return (
    <div className="px-1 pt-2 pb-4 sm:px-2">
      <h1 className="max-w-[24ch] font-display text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] leading-[1.08] font-medium tracking-[-0.025em] text-balance">
        {a.ask}
      </h1>
      <p className="mt-4 max-w-[68ch] text-lg text-fg/75">{a.short}</p>
    </div>
  );
}

/** The same on the front page, where nobody asked anything yet: small, since the line itself is the news there. */
export function Intro({ a }: { a: Pick<Answer, "ask" | "short"> }) {
  return (
    <div className="px-1 pb-1 sm:px-2">
      <h1 className="font-display text-xl leading-tight font-medium tracking-[-0.015em] text-balance">{a.ask}</h1>
      <p className="mt-1.5 max-w-[92ch] text-fg/70">{a.short}</p>
    </div>
  );
}

/** The answer in full, for whoever reads. */
export function Reply({ a }: { a: Pick<Answer, "sections"> }) {
  return (
    <article className={cx(PANEL, "p-5 sm:p-7")}>
      <div className="gap-x-12 lg:columns-2">
        {a.sections.map((s) => (
          <Said key={s.title} {...s} />
        ))}
      </div>
    </article>
  );
}

function Said({ title, text, list, steps }: Section) {
  return (
    <section className="mb-8 max-w-[68ch] break-inside-avoid last:mb-0">
      <h2 className="font-display text-xl leading-tight font-medium tracking-[-0.015em]">{title}</h2>
      {text && (
        <p className="mt-3 text-fg/75">
          <Words text={text} />
        </p>
      )}
      {list && (
        <ul className="mt-2">
          {list.map((line) => (
            <li key={line} className="border-t border-edge py-2.5 text-fg/75 first:border-t-0">
              <Line text={line} />
            </li>
          ))}
        </ul>
      )}
      {steps && (
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-fg/75 marker:text-signal">
          {steps.map((line) => (
            <li key={line} className="pl-1.5">
              <Words text={line} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

/** What comes before a colon is what the line is about. */
function Line({ text }: { text: string }) {
  const [, name, rest] = /^([^:.[]{2,70}):( .+)$/s.exec(text) ?? [];
  if (!name) return <Words text={text} />;
  return (
    <>
      <strong className="font-medium text-fg">{name}:</strong>
      <Words text={rest} />
    </>
  );
}

/** A text in which `[words](/slug)` leads to another answer. */
function Words({ text }: { text: string }) {
  // split by a pattern with two groups: a text, the words, their address, and so on
  return text.split(LINK).map((part, i, all) =>
    i % 3 === 0 ? (
      part
    ) : i % 3 === 1 ? (
      <Link
        key={i}
        href={all[i + 1]}
        prefetch={false}
        className="text-fg underline decoration-signal/60 underline-offset-4 transition-colors hover:decoration-signal"
      >
        {part}
      </Link>
    ) : null,
  );
}

/** Every question that has a page, except the one that is open. */
export function Questions({ but }: { but?: string }) {
  return (
    <nav className={cx(PANEL, "p-5 sm:p-7")} aria-labelledby="questions">
      <h2 id="questions" className="font-display text-xl leading-tight font-medium tracking-[-0.015em]">
        What people ask
      </h2>
      <ul className="mt-3 grid gap-x-12 sm:grid-cols-2">
        {ANSWERS.filter((a) => a.slug !== but).map((a) => (
          <li key={a.slug} className="border-t border-edge">
            {/* fetching all of them ahead would spoil a speed test */}
            <Link
              href={`/${a.slug}`}
              prefetch={false}
              className="block py-3 underline decoration-transparent underline-offset-4 transition-colors hover:decoration-signal"
            >
              {a.ask}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
