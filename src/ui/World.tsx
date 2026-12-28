import { useEffect, useMemo, useRef, useState } from "react";
import type { Case } from "../detective/case";
import { country, fibreMs } from "../detective/deduce";
import { globe, SLOWED } from "../world/globe";
import { places, REGIONS, type Spot } from "../world/places";
import { cx, Empty, ms } from "./bits";

export default function World({ c }: { c: Case }) {
  const [over, setOver] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ball = useRef<ReturnType<typeof globe> | null>(null);
  const { device, who, world } = c;
  const { here, colo } = useMemo(() => {
    const byClock = device ? places.zone(device.zone) : null;
    const colo = who ? places.colo(who.colo) : null;
    // with a VPN the clock tells another country than the address: then the line starts at the data centre
    return { here: byClock && (!who || who.country === byClock.country) ? byClock : colo, colo };
  }, [device, who]);
  const cities = useMemo(
    () =>
      (world ?? [])
        .flatMap((r) => {
          const spot = places.region(r.id);
          return spot ? [{ ...spot, ms: r.ms }] : [];
        })
        .sort((a, b) => (a.ms ?? 1e9) - (b.ms ?? 1e9)),
    [world],
  );

  useEffect(() => {
    const made = globe(canvas.current!);
    ball.current = made;
    return () => made.stop();
  }, []);
  useEffect(() => ball.current?.show({ here, cities, over }), [here, cities, over]);

  const longest = Math.max(1, ...cities.map((r) => r.ms ?? 0));
  const told = label(here, colo, c);
  return (
    <div className="grid items-center gap-x-12 gap-y-6 lg:grid-cols-2">
      <canvas
        ref={canvas}
        role="img"
        aria-label={told}
        className="mx-auto aspect-square w-full max-w-[540px] cursor-grab touch-pan-y active:cursor-grabbing"
      />
      <div className="min-w-0">
        <p className="mb-4 text-dim">
          {told}{" "}
          {cities.length > 0 &&
            `Each light goes there and back in the time it really took, slowed down ${SLOWED} times.`}
        </p>
        {cities.length > 0 ? (
          <ol onPointerLeave={() => setOver(null)}>
            {cities.map((r) => {
              const least = here ? fibreMs(places.km(here, r)) : 0;
              return (
                <li
                  key={r.id}
                  onPointerEnter={() => setOver(r.id)}
                  className={cx(
                    "grid grid-cols-[96px_1fr_72px] items-center gap-3 rounded-md px-2 py-[3px]",
                    over === r.id && "bg-fg/6",
                  )}
                  title={r.ms !== null && least >= 20 ? `A straight fibre would need ${ms(least)} ms` : undefined}
                >
                  <span className="truncate">{r.city}</span>
                  <span className="h-1 rounded-full bg-edge text-signal">
                    {r.ms !== null && (
                      <span
                        className={cx("block h-full rounded-full bg-current", over === r.id && "lit")}
                        style={{ width: `${(r.ms / longest) * 100}%` }}
                      />
                    )}
                  </span>
                  <span className={cx("text-right readout", r.ms === null && "text-alarm")}>
                    {r.ms === null ? "no answer" : `${ms(r.ms)} ms`}
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <Empty>Investigate, and the way to {REGIONS.length} cities is timed.</Empty>
        )}
      </div>
    </div>
  );
}

function label(here: Spot | null, colo: (Spot & { city: string }) | null, c: Case) {
  if (!colo || !c.who) return "Your place on the globe shows once the internet answers.";
  const km = here && here !== colo ? places.km(here, colo) : 0;
  return `From ${country(c.who.country)}, you reach Cloudflare in ${colo.city}${km > 50 ? `, about ${Math.round(km / 10) * 10} km away` : ""}.`;
}
