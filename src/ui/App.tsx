"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { APP } from "../app";
import { quality } from "../detective/quality";
import { Frame } from "../frame/Frame";
import { alerts, askAround, begin, investigate, type Session } from "../session";
import { Activity } from "./Activity";
import { Alarm } from "./Alarm";
import { Backbone } from "./Backbone";
import { clock, cover, Panel } from "./bits";
import { Connection } from "./Connection";
import { Pill } from "./controls";
import { Servers, Session as LongSession } from "./Play";
import { Security } from "./Security";
import { Findings, Uses } from "./Findings";
import { Services } from "./Services";
import { Speed } from "./Speed";
import { StatusCards } from "./StatusCards";
import { steadiness } from "../watch/steady";
import { useSession } from "./useSession";
import { Verdict } from "./Verdict";
import { Watch } from "./Watch";

// the map's coastlines weigh as much as everything else on the first screen: they may come after it
const World = dynamic(() => import("./World"), { ssr: false, loading: () => <div className="aspect-[2/1]" /> });

export function App() {
  const s = useSession();
  const [hidden, setHidden] = useState(false);
  useEffect(begin, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input, textarea, select")) return;
      if (e.key === "r") void investigate();
      else if (e.key === "/") {
        e.preventDefault();
        document.getElementById("order")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const show = hidden ? cover(s.case) : (text: string) => text;

  return (
    <>
      <Alarm s={s} />
      <Frame app={APP}>
        <div className="w-full max-w-[1240px] space-y-4 text-base">
          <Verdict s={s} />
          <Speed s={s} />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <Panel title="What it found">
              <Findings findings={s.findings} busy={!!s.step} ran={!!s.case.speed} show={show} />
            </Panel>
            <Panel title="Good for">
              <Uses all={quality(s.case, steadiness(s.minutes))} kind={s.kind} />
            </Panel>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title="Where your games are">
              <Servers world={s.case.world} s={s} />
            </Panel>
            <Panel title="Long sessions">
              <LongSession s={s} />
            </Panel>
          </div>
          <Panel
            title="What the internet runs on"
            about="Most sites and apps stand on a few companies. When one of these is unwell, much of what you use is too."
          >
            <Backbone c={s.case} seen={s.seen} />
          </Panel>
          <Panel
            title="Is it you, or is it them?"
            about={<Around s={s} />}
            aside={
              <Pill disabled={!!s.step || !!s.where?.at} onClick={() => void askAround()}>
                ask again
              </Pill>
            }
          >
            <Services c={s.case} />
            <p className="mt-5 text-sm text-dim">
              A dash means the company publishes no status that a page can read. The marks lead to the official pages.
            </p>
          </Panel>
          <StatusCards s={s} />
          <Panel title="How exposed you are">
            <Security s={s} />
          </Panel>
          <Panel title="The world from here">
            <World c={s.case} />
          </Panel>
          <div className="grid gap-4 lg:grid-cols-2">
            <Panel
              title="Your connection"
              aside={<Pill onClick={() => setHidden(!hidden)}>{hidden ? "show addresses" : "hide addresses"}</Pill>}
            >
              <Connection c={s.case} hidden={hidden} />
            </Panel>
            <Panel title="On record">
              <Watch s={s} />
            </Panel>
          </div>
          <Activity lines={s.lines} show={show} />
          <p className="pt-1 text-center text-sm text-dim max-md:hidden">
            Results stay in this browser. Press <Key>r</Key> to investigate, <Key>/</Key> to give an order.
          </p>
        </div>
      </Frame>
    </>
  );
}

function Around({ s }: { s: Session }) {
  const { services, official } = s.case;
  if (!services || !official) return "What answers from here, and what each company says of itself.";
  const up = services.filter((x) => x.ok).length;
  const told = [...new Set(alerts(s).flatMap((a) => (a.level === "info" || a.who.startsWith("Your ") ? [] : [a.who])))];
  return `${up} of ${services.length} answer from here. ${
    told.length ? `Trouble reported by ${told.join(", ")}.` : "No company reports trouble."
  } Asked at ${clock(s.officialAt ?? s.case.at).slice(0, 5)}.`;
}

const Key = ({ children }: { children: string }) => (
  <kbd className="mx-0.5 inline-grid size-5 place-items-center rounded-md border border-edge readout text-fg">
    {children}
  </kbd>
);
