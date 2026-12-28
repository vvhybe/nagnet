import { useEffect, useRef } from "react";
import type { Rays } from "../rays/rays";
import type { Session } from "../session";
import { glowOf, lineOf } from "./glow";

const PAPER = "(prefers-color-scheme: light)";
const lit = (s: Session) => glowOf(s, matchMedia(PAPER).matches, document.documentElement.clientWidth);
/** How strong the ring of one answer is. The visitor's own click makes one of 0.8. */
const ANSWER = 0.14;

/** The line as light, behind everything (glow.ts says what it shows). It says nothing that isn't written on the page too. */
export function Light({ s }: { s: Session }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const rays = useRef<Rays>(null);
  const latest = useRef(s);

  useEffect(() => {
    latest.current = s;
    rays.current?.glow(lit(s));
  }, [s]);

  useEffect(() => {
    let gone = false;
    const paper = matchMedia(PAPER);
    const place = () => rays.current?.glow(lit(latest.current));
    paper.addEventListener("change", place);
    window.addEventListener("resize", place);
    // after the page is there: words first
    void import("../rays/rays").then(({ shine }) => {
      if (!gone && canvas.current) rays.current = shine(canvas.current, lit(latest.current));
    });
    return () => {
      gone = true;
      paper.removeEventListener("change", place);
      window.removeEventListener("resize", place);
      rays.current?.stop();
      rays.current = null;
    };
  }, []);

  // each answer of the watch runs down the light, once a second. None, and it stays dark
  const answered = s.beats.findLast((b) => b.back !== null)?.sent ?? 0;
  const testing = s.step === "down" || s.step === "up";
  useEffect(() => {
    if (answered && !testing) rays.current?.ripple(ANSWER);
  }, [answered, testing]);

  // the line is back: the light comes in again
  const line = lineOf(s);
  const before = useRef(line);
  useEffect(() => {
    if (before.current === "cut" && line === "clear") rays.current?.dawn();
    before.current = line;
  }, [line]);

  return (
    <div className="light" data-line={line} aria-hidden>
      <canvas ref={canvas} />
    </div>
  );
}
