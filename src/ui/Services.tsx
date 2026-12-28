import { Minus } from "@phosphor-icons/react";
import type { Case } from "../detective/case";
import { SERVICES, type Group, type Known } from "../status/sources";
import { Brand } from "./brands";
import { alertsOf, levelOf } from "../status/alerts";
import { cx, Light, ms } from "./bits";
import { Tip, Tips } from "./controls";

const GROUPS: Group[] = ["Social", "Play", "Everyday", "Build"];
const COLUMNS = "grid grid-cols-[20px_minmax(0,1fr)_auto_60px] items-center gap-x-3";

/** Two answers side by side: does it answer from here, and what does the company itself say. */
export function Services({ c }: { c: Case }) {
  return (
    <Tips>
      <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
        {GROUPS.map((group) => (
          <div key={group} className="min-w-0">
            <div className={cx(COLUMNS, "pb-3 readout text-dim")}>
              <h3 className="col-span-2 font-sans text-base leading-none font-medium text-fg">{group}</h3>
              <span>from here</span>
              <span className="text-right">official</span>
            </div>
            <ul>
              {SERVICES.filter((k) => k.group === group).map((k) => (
                <Row key={k.name} known={k} c={c} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Tips>
  );
}

function Row({ known: { name, page, read, only }, c }: { known: Known; c: Case }) {
  const mine = c.services?.find((s) => s.name === name);
  const told = c.official?.[name];
  // work on one app is no trouble: what is left is what to know
  const all = alertsOf(name, told, page).filter((a) => a.level !== "info");
  const level = levelOf(all);
  const words = !read
    ? (only ?? "")
    : told
      ? `${told.says}.${only ? ` ${only}` : ""}`
      : told === null
        ? "Its status page couldn't be read just now."
        : "Not asked yet.";
  const mark = told ? <Light level={level} size={20} /> : <Minus size={16} className="text-dim" />;
  const target = "relative grid size-6 place-items-center rounded-full before:absolute before:-inset-2.5";
  return (
    <li className={cx(COLUMNS, "min-h-11 border-t border-edge py-2")}>
      <Brand name={name} />
      <span className="min-w-0">
        <span className="block truncate">{name}</span>
        {level && <span className="line-clamp-2 text-xs leading-snug text-dim">{all[0].title}</span>}
      </span>
      <span className={cx("readout", mine && !mine.ok ? "text-alarm" : "text-dim")}>
        {!mine ? "–" : mine.ok ? `${ms(mine.ms)} ms` : "no answer"}
      </span>
      <span className="flex justify-end">
        <Tip
          says={words}
          render={
            page ? (
              <a
                href={page}
                target="_blank"
                rel="noopener noreferrer"
                className={cx(target, "hover:ring hover:ring-signal")}
              />
            ) : (
              <button type="button" className={target} />
            )
          }
        >
          {mark}
          <span className="sr-only">
            {words} {page && `Opens the status page of ${name}.`}
          </span>
        </Tip>
      </span>
    </li>
  );
}
