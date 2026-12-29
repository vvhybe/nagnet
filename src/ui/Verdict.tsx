import { useState, type FormEvent } from "react";
import type { Case } from "../detective/case";
import { CAUSES } from "../detective/causes";
import type { Location } from "../detective/locate";
import { report } from "../detective/report";
import { numbers } from "../detective/quality";
import { checkRouter, investigate, look, remark, setKind, setLight, type Session, type Step } from "../session";
import { MARK } from "../mark";
import { SITE } from "../site";
import { cx, PANEL, plural, Sign, SURE, WEIGHTS } from "./bits";
import { Field, Live, Pick, Pill } from "./controls";
import { Num } from "./Num";
import { Path } from "./Path";

const DOING: Record<Step, string> = {
  looking: "Following the line",
  idle: "Feeling the line at rest",
  down: "Filling the way down",
  up: "Filling the way up",
  around: "Calling around the world",
};

/** What is the matter, in one sentence, and where on the way it is. */
export function Verdict({ s }: { s: Session }) {
  const { where, step } = s;
  return (
    <>
      <div className={cx(PANEL, "relative overflow-hidden bg-(--pane)!")}>
        <span className="pointer-events-none absolute inset-0 gridded" aria-hidden />
        <div className="relative p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-6">
            <Headline s={s} />
            <Actions s={s} broken={!!where?.at} />
          </div>
          <div className="mt-8 sm:mt-10">
            <Path where={where} c={s.case} step={step} beats={s.beats} />
          </div>
          <RouterCheck where={where} c={s.case} />
        </div>
        <Signal s={s} />
      </div>
      <Break where={where} />
    </>
  );
}

/** While he works, he keeps talking. */
const MUTTERS: Partial<Record<Step, string>> = {
  looking: "Nag, nag. Who's there?",
  idle: "Hold still. I'm taking its pulse.",
  down: "This may hurt. Not me.",
  up: "Now the way up, which nobody checks. That's where the lies are.",
  around: "Asking everyone else whether they hate your line too.",
};

function Headline({ s }: { s: Session }) {
  const { where, step, case: c } = s;
  const worst = s.findings.find((f) => f.weight === "bad" || f.weight === "warn");
  const broken = !!where?.at;
  const said = step ? (s.kind ? null : (MUTTERS[step] ?? null)) : remark(s);
  const tested = !step && !broken && !!c.speed;
  // a clear line can still be a poor one: once it is measured, the worst finding speaks
  const told = tested && worst ? worst : null;
  const fact = step ? DOING[step] : told ? told.title : (where?.title ?? "Following the line");
  // after a test the detective has the first word. A break is no time for jokes: there the fact comes first
  const title = tested && said ? said : fact;
  const text = step
    ? step === "down" || step === "up"
      ? "The line is kept full for a few seconds, and asked tiny questions meanwhile."
      : "Every answer, and every silence, is a clue."
    : told
      ? told.detail
      : (where?.explain ?? "Asking the first few servers.");
  const n = numbers(c);
  return (
    // as tall from the start as it is once the line has been followed, or everything below it jumps
    <div
      className="min-h-[205px] min-w-0 flex-1 basis-[440px] min-[430px]:min-h-[152px] sm:min-h-[138px]"
      role="status"
    >
      <p
        // what is there when the page opens stands still: only news comes in
        key={title}
        className={cx(
          (where || step) && "arrive",
          "max-w-[26ch] font-display text-[clamp(1.75rem,1.2rem+2vw,2.75rem)] leading-[1.08] font-medium tracking-[-0.025em] text-balance has-[[data-long]]:max-w-[34ch] has-[[data-long]]:text-[clamp(1.5rem,1.15rem+1.35vw,2.25rem)] has-[[data-long]]:leading-[1.14]",
        )}
      >
        {title}
        {title.length > 45 && <span data-long hidden />}
      </p>
      {tested && (
        <p className="mt-4 readout text-sm text-signal">
          <Num value={n.down} decimals="speed" /> Mbps down, <Num value={n.up} decimals="speed" /> up,{" "}
          <Num value={n.idle} /> ms away
        </p>
      )}
      {said && title !== said && <p className="mt-3 max-w-[58ch] text-lg">{said}</p>}
      <p className={cx("mt-3 max-w-[64ch] text-fg/70", !said && "text-lg")}>
        {title !== fact && <strong className="font-medium text-fg">{fact}. </strong>}
        {text}
      </p>
      {broken && !step && (
        <p className="mt-3 flex items-center gap-2.5 readout text-alarm">
          <Live className="text-alarm" />
          {SURE[where.confidence]}
          {s.outage && `, down since ${new Date(s.outage.from).toTimeString().slice(0, 5)}`}
        </p>
      )}
      {s.trouble && !step && (
        <p className="mt-3 flex items-center gap-2.5">
          <Sign mark={WEIGHTS.warn} size={18} />
          {s.trouble}
        </p>
      )}
    </div>
  );
}

/** The speed as it is this second, where the eye already is. It stands in for the choice, which can't be made now. */
function Reading({ s }: { s: Session }) {
  const way = s.step === "up" ? "up" : "down";
  const now = s.live[way].at(-1)?.mbps;
  return (
    <p className="flex min-h-9.5 items-baseline gap-2 readout text-signal" aria-hidden>
      <span className="font-display text-4xl leading-none font-medium tracking-[-0.02em] tabular-nums lit">
        <Num value={now} none="--" decimals="speed" live />
      </span>
      Mbps {way}
    </p>
  );
}

function Actions({ s, broken }: { s: Session; broken: boolean }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report(s.case, s.where, s.findings, SITE.full));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // the browser refused: the report command shows the same text
    }
  };
  const again = broken || !!s.case.speed;
  return (
    <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
      <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <Pill
          kind="main"
          className="max-sm:flex-1"
          disabled={!!s.step}
          onClick={() => void (broken ? look() : investigate())}
        >
          {s.step && <Live />}
          {s.step ? "investigating" : broken ? "look again" : again ? "investigate again" : "investigate"}
        </Pill>
        {again && (
          <Pill kind="line" className="max-sm:flex-1" disabled={!!s.step} onClick={() => void copy()}>
            {copied ? "copied" : "copy report"}
          </Pill>
        )}
      </div>
      {(s.step === "down" || s.step === "up") && <Reading s={s} />}
      {!broken && s.step !== "down" && s.step !== "up" && (
        <div className="flex min-h-9.5 flex-wrap items-center gap-x-3 gap-y-2 sm:flex-row-reverse">
          <Pick
            about="How much the test may use"
            all={[
              [false, "full test"],
              [true, "save data"],
            ]}
            chosen={s.light}
            onPick={setLight}
            disabled={!!s.step}
          />
          <span className="readout text-dim">{s.light ? "40 MB at most" : "up to 450 MB"}</span>
        </div>
      )}
      <button
        type="button"
        onClick={() => setKind(!s.kind)}
        className="relative self-start text-sm text-dim underline decoration-fg/25 underline-offset-4 before:absolute before:-inset-3 hover:text-fg hover:decoration-signal sm:self-end"
      >
        {s.kind ? "nag me" : "stop nagging"}
      </button>
    </div>
  );
}

/** The mark, at work: its tips flash with every answer of the watch, and are red while none comes. */
const Magnet = ({ beat, out }: { beat: number; out: boolean }) => (
  <svg viewBox="10 9 28 30" className="mb-1 h-8 w-auto shrink-0 max-sm:hidden" aria-hidden>
    <path d={MARK.body} className="fill-fg" />
    <path key={out ? "out" : beat} d={MARK.tips} className={out ? "fill-alarm" : "tick fill-signal"} />
  </svg>
);

const SHOWN = 120;
/** The signal itself: one stroke a second, as tall as the answer took long. A silence runs the full height, in red. */
function Signal({ s }: { s: Session }) {
  const beats = s.beats.slice(-SHOWN);
  const last = beats.at(-1)?.sent ?? 0;
  const took = beats.flatMap((b) => (b.back === null ? [] : [b.back - b.sent]));
  const top = Math.max(12, ...took);
  const lost = beats.filter((b) => b.back === null && last - b.sent > 1500).length;
  const now = took.at(-1);
  return (
    <div className="relative flex items-end gap-5 border-t border-edge px-5 py-3 sm:px-7">
      <Magnet beat={beats.findLast((b) => b.back !== null)?.sent ?? 0} out={!!s.outage} />
      <div className="w-24 shrink-0 readout">
        <p className="text-dim">signal</p>
        <p className={cx("text-base", s.outage ? "text-alarm" : "text-fg")}>
          {s.outage ? "lost" : now === undefined ? "–" : <Num value={now} live suffix=" ms" />}
        </p>
      </div>
      <svg
        viewBox={`0 0 ${SHOWN * 6} 40`}
        preserveAspectRatio="xMaxYMax slice"
        className="h-10 min-w-0 flex-1"
        role="img"
        aria-label={`The last ${plural(beats.length, "second")}: ${lost ? `${lost} without an answer` : "all answered"}`}
      >
        <path d={`M0 39.5H${SHOWN * 6}`} stroke="var(--color-edge)" />
        {beats.map((b, i) => {
          const x = (SHOWN - beats.length + i) * 6 + 3;
          const waiting = b.back === null && last - b.sent <= 1500;
          const tall = waiting ? 2 : b.back === null ? 36 : Math.max(3, ((b.back - b.sent) / top) * 36);
          return (
            <path
              key={b.sent}
              d={`M${x} 39v-${tall.toFixed(1)}`}
              stroke={waiting ? "var(--color-dim)" : b.back === null ? "var(--color-alarm)" : "var(--color-signal)"}
              strokeWidth={2}
              // the older, the fainter
              opacity={0.25 + 0.75 * ((SHOWN - beats.length + i) / SHOWN)}
            />
          );
        })}
      </svg>
      <p
        className={cx("flex shrink-0 items-center gap-2 readout", s.kept ? "text-fg" : "text-dim")}
        title="The page is kept in this browser and opens without internet"
      >
        {s.kept && <Live still />}
        {s.kept ? "works offline" : <span className="max-sm:hidden">not kept offline yet</span>}
      </p>
    </div>
  );
}

/** Where it broke, on what evidence, and what to do: the part that other speed tests leave out. */
function Break({ where }: { where: Location | null }) {
  if (!where?.at) return null;
  return (
    <div className={cx(PANEL, "grid gap-x-14 gap-y-8 border-alarm/45! p-5 sm:p-7 lg:grid-cols-[3fr_2fr]")}>
      <div>
        <h2 className="mb-4 font-display text-xl font-medium tracking-[-0.015em]">What to do, in this order</h2>
        <ol className="space-y-3.5">
          {where.steps.map((step, i) => (
            <li key={step} className="flex gap-4">
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-signal readout text-fg">
                {i + 1}
              </span>
              <span className="max-w-[66ch] pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h2 className="mb-4 font-display text-xl font-medium tracking-[-0.015em]">How it knows</h2>
        <ol className="space-y-2.5">
          {where.path.map(({ ask, told }) => (
            <li key={ask}>
              <span className="block text-sm text-dim">{ask}</span>
              {told}
            </li>
          ))}
        </ol>
        {where.or.length > 0 && (
          <>
            <h2 className="mt-7 mb-3 font-display text-xl font-medium tracking-[-0.015em]">
              What it could be, likeliest first
            </h2>
            <ol className="space-y-2">
              {[where.cause, ...where.or].map((cause, i) => (
                <li key={cause} className={i ? "text-dim" : ""}>
                  {CAUSES[cause]}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

/** Asks for the router, or for its address when the usual ones are silent. */
function RouterCheck({ where, c }: { where: Location | null; c: Case }) {
  const [ip, setIp] = useState("");
  const router = c.scene?.router;
  // on a wide screen this is in sight from the start: its place is kept until it is known what goes there
  if (!router || !where) return <div className="mt-6 h-10 max-sm:hidden" />;
  if (router.state === "answered" || c.scene?.mobile || where.at === "link" || where.at === "device") return null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ip.trim()) void checkRouter(ip.trim());
  };
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3 text-sm text-dim">
      {router.state === "unasked" ? (
        <>
          <Pill className="text-fg" onClick={() => void checkRouter()}>
            check my router
          </Pill>
          <p className="max-w-[74ch] flex-1 basis-80">
            Your browser will ask if this page may reach your home network. It only checks whether the router answers.
            Say yes while things work, and later the page can tell a dead router from a dead line.
          </p>
        </>
      ) : router.state === "silent" ? (
        <form onSubmit={submit} className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label htmlFor="router-ip">No router answers at the usual addresses. Yours is at</label>
          <Field
            id="router-ip"
            value={ip}
            onChange={(e) => setIp(e.target.value)}
            placeholder={router.ip ?? "192.168.1.1"}
            inputMode="decimal"
            pattern="\s*(10|192\.168|172\.(1[6-9]|2[0-9]|3[01]))(\.[0-9]{1,3})+\s*"
            title="An address inside your home, like 192.168.1.1"
            className="w-40 readout text-fg"
          />
          <Pill type="submit" className="text-fg">
            ask it
          </Pill>
        </form>
      ) : (
        <p className="max-w-[80ch]">
          {router.state === "denied"
            ? "This page isn't allowed to reach your home network, so it can't check the router. You can change that in the browser's site settings."
            : "This browser lets no page check the router. Chrome and Edge do, if you agree."}
        </p>
      )}
    </div>
  );
}
