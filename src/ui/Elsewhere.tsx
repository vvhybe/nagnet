import { useState, type FormEvent } from "react";
import { hostIn } from "../clues/names";
import { judge, type Mine, type Place } from "../road/world";
import { askElsewhere, type Session } from "../session";
import type { Level } from "../status/read";
import { cx, Light, ms, Out } from "./bits";
import { Field, Live, Pill } from "./controls";

/** Any site, asked from this browser and from other people's networks: down for everyone, or only here? */
export function Elsewhere({ s }: { s: Session }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const { host, asking, answer, trouble } = s.elsewhere;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const site = hostIn(text);
    setWrong(!site);
    if (site) void askElsewhere(site);
  };
  const verdict = host && answer ? judge(host, answer) : null;
  return (
    <div className="mb-8 border-b border-edge pb-8">
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2" noValidate>
        <label htmlFor="any-site" className="mb-1 w-full font-medium">
          Is another site down, for everyone or just for you?
        </label>
        <Field
          id="any-site"
          type="url"
          inputMode="url"
          enterKeyHint="go"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (wrong) setWrong(!hostIn(e.target.value));
          }}
          placeholder="example.com"
          maxLength={300}
          aria-invalid={wrong}
          aria-describedby="any-site-about"
          className="w-64 flex-1 sm:flex-none"
        />
        <Pill type="submit" disabled={asking}>
          {asking && <Live />}
          {asking ? "asking" : "ask the world"}
        </Pill>
        <p id="any-site-about" className="mt-1 w-full text-sm text-dim">
          {wrong ? (
            <span className="text-alert">That isn&apos;t the address of a site. It looks like example.com.</span>
          ) : (
            <>
              Asked from here, from your provider&apos;s network and country if somebody there helps, and from three
              continents, by <Out href="https://globalping.io">Globalping</Out>. It makes public which site was asked
              about.
            </>
          )}
        </p>
      </form>
      <div role="status">
        {trouble && <p className="mt-4 text-alert">{trouble}</p>}
        {asking && <p className="mt-4 text-dim">Asking for {host}. It takes a few seconds.</p>}
        {verdict && (
          <div className="mt-5">
            <p className="flex items-start gap-2.5 text-lg leading-snug font-medium">
              <Light level={verdict.level} className="mt-0.5" />
              <span className="min-w-0 break-words">{verdict.title}</span>
            </p>
            <p className="mt-1 max-w-[80ch]">{verdict.detail}</p>
          </div>
        )}
      </div>
      {answer && (
        <ul className="mt-4 grid gap-x-10 md:grid-cols-2">
          <Seen {...mineOf(answer.mine)} />
          {answer.places.map((p, i) => (
            <Seen key={i} {...placeOf(p)} />
          ))}
        </ul>
      )}
    </div>
  );
}

type Row = { where: string; also: string; says: string; level?: Level | null; took: number | null };

const MINE: Record<Mine["state"], [string, Level | null | undefined]> = {
  up: ["answers", null],
  silent: ["no answer", "critical"],
  blocked: ["blocked on your side", "warning"],
  sealed: ["can't be tested from a page", undefined],
};
const mineOf = ({ state, ms }: Mine): Row => ({
  ...{ where: "Here", also: "this browser", says: MINE[state][0], level: MINE[state][1] },
  took: state === "up" ? ms : null,
});
const ALSO = { provider: "your provider's network", country: "in your country", far: "" };
const placeOf = (p: Place): Row => ({
  ...{ where: p.city, also: ALSO[p.near] || `${p.country}, ${p.network}`, says: p.says, took: p.ms },
  level: p.up ? null : p.up === false ? "critical" : undefined,
});

const Seen = ({ where, also, says, level, took }: Row) => (
  <li className="flex items-center gap-3 border-t border-edge py-2.5">
    {level === undefined ? (
      <span className="w-[18px] text-center text-dim" aria-hidden>
        –
      </span>
    ) : (
      <Light level={level} />
    )}
    <span className="min-w-0 flex-1">
      <span className="block leading-tight">{where}</span>
      <span className="mt-0.5 block truncate text-sm text-dim">{also}</span>
    </span>
    <span className={cx("shrink-0 text-right text-sm", level === "critical" ? "text-alarm" : "text-dim")}>
      {says}
      {took !== null && <span className="readout"> {ms(took)} ms</span>}
    </span>
  </li>
);
