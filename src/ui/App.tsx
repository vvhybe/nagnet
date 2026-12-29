"use client";

import dynamic from "next/dynamic";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import type { Part } from "../answers/answers";
import { quality } from "../detective/quality";
import { askAround, begin, checkRoad, investigate } from "../session";
import { Activity } from "./Activity";
import { Alarm } from "./Alarm";
import { cover, Panel } from "./bits";
import { Connection } from "./Connection";
import { Live, Pill } from "./controls";
import { Dressed } from "./Dressed";
import { Elsewhere } from "./Elsewhere";
import { Servers, Session as LongSession } from "./Play";
import { Road } from "./Road";
import { Security } from "./Security";
import { Findings, Uses } from "./Findings";
import { Light } from "./Light";
import { Services, summary } from "./Services";
import { Speed } from "./Speed";
import { StatusCards } from "./StatusCards";
import { steadiness } from "../watch/steady";
import { useSession } from "./useSession";
import { Verdict } from "./Verdict";
import { Watch } from "./Watch";

// the map's coastlines weigh as much as everything else on the first screen: they may come after it
const World = dynamic(() => import("./World"), { ssr: false, loading: () => <div className="aspect-[2/1]" /> });

type Props = {
  /** The page's heading: the question it was opened with, or what the app is for. */
  ask: ReactNode;
  /** The panel that answers it, which comes first; the answer in words follows it. */
  first?: Part;
  answer?: ReactNode;
  /** At the end of the page. */
  more: ReactNode;
};

export function App({ ask, first = "speed", answer, more }: Props) {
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

  // what the watch sees and what it wrote down belong to other panels, except where somebody came for just that
  const watchFirst = first === "watch";
  const long = (
    <Panel title="Long sessions">
      <LongSession s={s} />
    </Panel>
  );
  const record = (
    <Panel title="On record">
      <Watch s={s} />
    </Panel>
  );
  const parts: Record<Part | "world", ReactNode> = {
    speed: <Speed s={s} />,
    uses: (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel title="What it found">
          <Findings findings={s.findings} busy={!!s.step} ran={!!s.case.speed} show={show} />
        </Panel>
        <Panel title="Good for">
          <Uses all={quality(s.case, steadiness(s.minutes))} kind={s.kind} />
        </Panel>
      </div>
    ),
    watch: watchFirst && (
      <Pair>
        {long}
        {record}
      </Pair>
    ),
    play: (
      <Pair>
        <Panel title="Where your games are">
          <Servers world={s.case.world} s={s} />
        </Panel>
        {!watchFirst && long}
      </Pair>
    ),
    status: (
      <>
        <Panel
          title="Is it you, or is it them?"
          about={summary(s.case)}
          aside={
            <Pill disabled={!!s.step || !!s.where?.at} onClick={() => void askAround()}>
              ask again
            </Pill>
          }
        >
          <Elsewhere s={s} />
          <Services c={s.case} seen={s.seen} />
        </Panel>
        <StatusCards s={s} />
      </>
    ),
    road: (
      <Panel
        title="Can your line be fooled?"
        about="Networks tell each other where addresses live, and name servers tell you where sites are. Both believe a lie, unless somebody checks."
        aside={
          <Pill disabled={!!s.step || s.roading || !!s.where?.at} onClick={() => void checkRoad()}>
            {s.roading && <Live />}
            {s.roading ? "checking" : s.case.lookups ? "check again" : "check"}
          </Pill>
        }
      >
        <Road s={s} />
      </Panel>
    ),
    security: (
      <Panel title="How exposed you are">
        <Security s={s} />
      </Panel>
    ),
    world: (
      <Panel title="The world from here">
        <World c={s.case} />
      </Panel>
    ),
    connection: (
      <Pair>
        <Panel
          title="Your connection"
          aside={<Pill onClick={() => setHidden(!hidden)}>{hidden ? "show addresses" : "hide addresses"}</Pill>}
        >
          <Connection c={s.case} hidden={hidden} />
        </Panel>
        {!watchFirst && record}
      </Pair>
    ),
  };
  const order = [...new Set([first, ...Object.keys(parts)])] as (keyof typeof parts)[];

  return (
    <>
      <Alarm s={s} />
      <div className="relative isolate">
        <Light s={s} />
        <Dressed out={!!s.outage}>
          <div className="w-full max-w-[1240px] space-y-4 text-base">
            {ask}
            <Verdict s={s} />
            {order.map((part, i) => (
              <Fragment key={part}>
                {parts[part]}
                {i === 0 && answer}
              </Fragment>
            ))}
            <Activity lines={s.lines} show={show} />
            {more}
            <p className="pt-1 text-center text-sm text-dim max-md:hidden">
              Press <Key>r</Key> to investigate, <Key>/</Key> to give an order.
            </p>
          </div>
        </Dressed>
      </div>
    </>
  );
}

/** Two panels side by side, or one across. */
const Pair = ({ children }: { children: ReactNode }) => (
  <div className="grid gap-4 lg:auto-cols-fr lg:grid-flow-col">{children}</div>
);
const Key = ({ children }: { children: string }) => (
  <kbd className="mx-0.5 inline-grid size-5 place-items-center rounded-md border border-edge readout text-fg">
    {children}
  </kbd>
);
