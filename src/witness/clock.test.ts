import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClock, withoutPauses } from "./clock";

function fakePage() {
  const page = new EventTarget() as EventTarget & { visibilityState: DocumentVisibilityState };
  page.visibilityState = "visible";
  const show = (state: DocumentVisibilityState) => {
    page.visibilityState = state;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  return { page: page as unknown as Document, show };
}

describe("watched time", () => {
  beforeEach(() => void vi.useFakeTimers({ now: 0 }));
  afterEach(() => void vi.useRealTimers());

  it("stands still while the page is hidden, and for a second after", () => {
    const { page, show } = fakePage();
    const clock = createClock(Date.now, page);
    clock.start();
    vi.advanceTimersByTime(10_000);
    show("hidden");
    vi.advanceTimersByTime(60_000);
    expect(clock.time()).toBe(10_000);
    expect(clock.watching()).toBe(false);
    show("visible");
    vi.advanceTimersByTime(10_000);
    expect(clock.time()).toBe(19_000);
    expect(clock.watching()).toBe(true);
    expect(clock.pauses()).toEqual([10_000]);
  });

  it("tells when it stops and when it goes on, and a second look away is one pause", () => {
    const { page, show } = fakePage();
    const clock = createClock(Date.now, page);
    const told: string[] = [];
    clock.onPause(() => told.push(`pause ${clock.time()}`));
    clock.onResume(() => told.push(`resume ${clock.time()}`));
    clock.start();
    vi.advanceTimersByTime(5000);
    show("hidden");
    show("visible");
    vi.advanceTimersByTime(500);
    show("hidden");
    vi.advanceTimersByTime(3000);
    show("visible");
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(["pause 5000", "resume 5000"]);
    expect(clock.pauses()).toEqual([5000]);
  });

  it("places any moment, before the start and in a pause included", () => {
    const { page, show } = fakePage();
    vi.advanceTimersByTime(1000);
    const clock = createClock(Date.now, page);
    clock.start();
    vi.advanceTimersByTime(4000);
    show("hidden");
    vi.advanceTimersByTime(20_000);
    show("visible");
    vi.advanceTimersByTime(3000);
    expect(clock.at(400)).toBe(-600);
    expect(clock.at(3000)).toBe(2000);
    expect(clock.at(15_000)).toBe(4000);
    expect(clock.at(27_000)).toBe(5000);
  });

  it("doesn't start counting on a page that is hidden", () => {
    const { page, show } = fakePage();
    show("hidden");
    const clock = createClock(Date.now, page);
    clock.start();
    vi.advanceTimersByTime(5000);
    expect(clock.time()).toBe(0);
  });

  it("goes on once the line answers again: a phone's wifi may wake up seconds after its screen", () => {
    const { page, show } = fakePage();
    const clock = createClock(Date.now, page);
    let answered = false;
    clock.settle(() => () => answered);
    clock.start();
    vi.advanceTimersByTime(10_000);
    show("hidden");
    vi.advanceTimersByTime(3000);
    show("visible");
    vi.advanceTimersByTime(2400);
    expect(clock.time()).toBe(10_000);
    answered = true;
    vi.advanceTimersByTime(1100);
    expect(clock.time()).toBeGreaterThanOrEqual(11_000);
    expect(clock.time()).toBeLessThanOrEqual(11_100);
  });

  it("goes on after five seconds without an answer: by then it is the line", () => {
    const { page, show } = fakePage();
    const clock = createClock(Date.now, page);
    clock.settle(() => () => false);
    clock.start();
    vi.advanceTimersByTime(10_000);
    show("hidden");
    show("visible");
    vi.advanceTimersByTime(4900);
    expect(clock.watching()).toBe(false);
    vi.advanceTimersByTime(2100);
    expect(clock.time()).toBe(12_000);
  });

  it("asks anew each time the page is back, and tells each time it is gone", () => {
    const { page, show } = fakePage();
    const clock = createClock(Date.now, page);
    const told: string[] = [];
    clock.settle(() => (told.push("back"), () => false));
    clock.onHidden(() => told.push("gone"));
    clock.start();
    vi.advanceTimersByTime(5000);
    show("hidden");
    show("visible");
    vi.advanceTimersByTime(4000);
    show("hidden");
    vi.advanceTimersByTime(20_000);
    expect(clock.watching()).toBe(false);
    show("visible");
    expect(told).toEqual(["gone", "back", "gone", "back"]);
    expect(clock.pauses()).toEqual([5000]);
  });

  it("a page hidden before the start is a pause like any other", () => {
    const { page, show } = fakePage();
    show("hidden");
    const clock = createClock(Date.now, page);
    clock.start();
    expect(clock.pauses()).toEqual([0]);
  });
});

describe("shots across a pause", () => {
  it("are not evidence", () => {
    const across = { sent: 900, back: 1100 };
    const after = { sent: 1200, back: 1250 };
    const before = { sent: 100, back: 150 };
    expect(withoutPauses([before, across, after], [1000])).toEqual([before, after]);
  });
  it("nor is one that had no time to come back before it", () => {
    const early = { sent: 1000, back: null };
    const late = { sent: 2500, back: null };
    expect(withoutPauses([early, late], [5000])).toEqual([early]);
  });
  it("nor one sent while the page was hidden", () => {
    expect(withoutPauses([{ sent: 1000, back: 1000 }], [1000])).toEqual([]);
  });
});
