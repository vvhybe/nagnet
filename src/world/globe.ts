import { geoEquirectangular, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import land from "world-atlas/land-110m.json";
import type { Spot } from "./places";

/*
 * The earth as a turning ball of dots, and the ways from here to the cities that were timed. On each way runs a light
 * that needs as long as the real trip does, slowed down: near cities blink, far ones make you wait.
 */

type V = [number, number, number];
export type City = Spot & { id: string; city: string; ms: number | null };
export type Shown = { here: Spot | null; cities: City[]; over: string | null };

/** How many times slower than the truth the lights run. */
export const SLOWED = 10;
const TURN = 0.05; // radians a second
const TILT = 0.38;
const RAD = Math.PI / 180;

const vector = ({ lat, lon }: Spot): V => [
  Math.cos(lat * RAD) * Math.cos(lon * RAD),
  Math.cos(lat * RAD) * Math.sin(lon * RAD),
  Math.sin(lat * RAD),
];

/** Dots spread evenly over the land, found once by painting it and looking where the paint is. */
let dots: V[] | undefined;
function landDots(): V[] {
  const [w, h] = [720, 360];
  const sheet = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true })!;
  const topology = land as unknown as Topology;
  const flat = geoEquirectangular()
    .scale(w / (2 * Math.PI))
    .translate([w / 2, h / 2]);
  geoPath(flat, sheet as unknown as CanvasRenderingContext2D)(feature(topology, topology.objects.land));
  sheet.fill();
  const paint = sheet.getImageData(0, 0, w, h).data;
  const found: V[] = [];
  const step = 2.1;
  for (let lat = -58; lat < 84; lat += step)
    for (let lon = -180; lon < 180; lon += step / Math.cos(lat * RAD)) {
      const [x, y] = [Math.floor((lon + 180) * 2), Math.floor((90 - lat) * 2)];
      if (paint[(y * w + x) * 4 + 3] > 127) found.push(vector({ lat, lon }));
    }
  return found;
}

/** The way between two places, along the ground and lifted off it, higher the farther it goes. */
function arc(a: V, b: V): V[] {
  const angle = Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const steps = Math.max(12, Math.round(angle * 28));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const [p, q] =
      angle < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * angle), Math.sin(t * angle)].map((v) => v / Math.sin(angle));
    const lift = 1 + Math.sin(Math.PI * t) * Math.min(0.19, angle * 0.13); // never off the canvas
    return [0, 1, 2].map((k) => (a[k] * p + b[k] * q) * lift) as V;
  });
}

export function globe(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const daylight = matchMedia("(prefers-color-scheme: light)");
  let shown: Shown = { here: null, cities: [], over: null };
  let ways: { city: City; line: V[] }[] = [];
  let ink = { fg: "", dim: "", signal: "", alarm: "", bg: "" };
  let [lon, tilt] = [0, TILT];
  let aim: number | null = null;
  let held = false;
  let seen = false;
  let frame = 0;
  let before = 0;

  const dress = () => {
    const style = getComputedStyle(canvas);
    const of = (name: string) => style.getPropertyValue(`--color-${name}`).trim();
    ink = { fg: of("fg"), dim: of("dim"), signal: of("signal"), alarm: of("alarm"), bg: of("bg") };
  };

  function draw(now: number) {
    const size = canvas.clientWidth;
    const dense = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(size * dense)) canvas.width = canvas.height = Math.round(size * dense);
    ctx.setTransform(dense, 0, 0, dense, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const [mid, r] = [size / 2, size * 0.415];
    const [cl, sl, ct, st] = [Math.cos(lon), Math.sin(lon), Math.cos(tilt), Math.sin(tilt)];
    /** Where a place falls on the screen, and how near it is: below zero it's on the far side. */
    const place = ([x, y, z]: V): V => {
      const [front, side] = [x * cl + y * sl, y * cl - x * sl];
      return [mid + side * r, mid - (z * ct - front * st) * r, front * ct + z * st];
    };
    const hidden = ([x, y, near]: V) => near < 0 && Math.hypot(x - mid, y - mid) < r;

    ctx.lineWidth = 1;
    ctx.strokeStyle = ink.dim;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(mid, mid, r, 0, 7);
    ctx.stroke();

    ctx.fillStyle = ink.fg;
    dots ??= landDots();
    for (const dot of dots) {
      const [x, y, near] = place(dot);
      if (near < 0) continue;
      ctx.globalAlpha = 0.16 + near * 0.5;
      ctx.fillRect(x - 0.8, y - 0.8, 1.6, 1.6);
    }

    for (const { city, line } of ways) {
      const over = shown.over === city.id;
      const spots = line.map(place);
      ctx.strokeStyle = ink.signal;
      ctx.lineWidth = over ? 2.5 : 1.25;
      ctx.globalAlpha = shown.over && !over ? 0.18 : over ? 1 : 0.6;
      ctx.beginPath();
      spots.forEach((s, i) =>
        i && !hidden(s) && !hidden(spots[i - 1]) ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]),
      );
      ctx.stroke();
      if (city.ms !== null && !still.matches) {
        // there and back, as the time was taken
        const trip = ((now / (city.ms * SLOWED)) % 1) * 2;
        const at = (trip > 1 ? 2 - trip : trip) * (line.length - 1);
        const [a, b] = [spots[Math.floor(at)], spots[Math.ceil(at)]];
        const light: V = [a[0] + (b[0] - a[0]) * (at % 1), a[1] + (b[1] - a[1]) * (at % 1), a[2]];
        if (!hidden(light)) {
          ctx.fillStyle = ink.signal;
          ctx.globalAlpha *= 0.4;
          ctx.beginPath();
          ctx.arc(light[0], light[1], 6, 0, 7);
          ctx.fill();
          ctx.globalAlpha = shown.over && !over ? 0.3 : 1;
          ctx.fillStyle = ink.fg;
          ctx.beginPath();
          ctx.arc(light[0], light[1], 2.2, 0, 7);
          ctx.fill();
        }
      }
    }

    ctx.textAlign = "center";
    ctx.font = `500 13px "Funnel Sans Variable", sans-serif`;
    for (const city of shown.cities) {
      const spot = place(vector(city));
      if (hidden(spot)) continue;
      const over = shown.over === city.id;
      ctx.globalAlpha = shown.over && !over ? 0.4 : 1;
      ctx.fillStyle = city.ms === null ? ink.alarm : ink.signal;
      ctx.beginPath();
      ctx.arc(spot[0], spot[1], over ? 5 : 3, 0, 7);
      ctx.fill();
      if (!over) continue;
      ctx.lineWidth = 5;
      ctx.strokeStyle = ink.bg;
      ctx.strokeText(city.city, spot[0], spot[1] - 13);
      ctx.fillStyle = ink.fg;
      ctx.fillText(city.city, spot[0], spot[1] - 13);
    }
    if (shown.here) {
      const spot = place(vector(shown.here));
      if (!hidden(spot)) {
        ctx.strokeStyle = ink.fg;
        ctx.fillStyle = ink.fg;
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(spot[0], spot[1], 3.5, 0, 7);
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(spot[0], spot[1], 9, 0, 7);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  const again = () => {
    if (!frame && seen) frame = requestAnimationFrame(tick);
  };
  function tick(now: number) {
    frame = 0;
    const passed = Math.min(0.1, (now - before) / 1000);
    before = now;
    if (aim !== null) {
      const left = Math.atan2(Math.sin(aim - lon), Math.cos(aim - lon));
      lon += still.matches ? left : left * Math.min(1, passed * 7);
    } else if (!held && !still.matches) lon += TURN * passed;
    draw(now);
    if (!still.matches) again();
  }

  const redress = () => {
    dress();
    again();
  };
  const sight = new IntersectionObserver(([entry]) => {
    seen = entry.isIntersecting;
    again();
  });
  const size = new ResizeObserver(again);
  let from: { x: number; y: number; lon: number; tilt: number } | null = null;
  const down = (e: PointerEvent) => {
    from = { x: e.clientX, y: e.clientY, lon, tilt };
    held = true;
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!from) return;
    const r = canvas.clientWidth * 0.415;
    lon = from.lon - (e.clientX - from.x) / r;
    tilt = Math.max(-1.2, Math.min(1.2, from.tilt + (e.clientY - from.y) / r));
    again();
  };
  const up = () => {
    from = null;
    held = false;
  };

  dress();
  sight.observe(canvas);
  size.observe(canvas);
  daylight.addEventListener("change", redress);
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return {
    show(next: Shown) {
      if (next.here && !shown.here) lon = next.here.lon * RAD;
      if (next.here !== shown.here || next.cities !== shown.cities) {
        const here = next.here && vector(next.here);
        ways = here
          ? next.cities.filter((c) => c.ms !== null).map((city) => ({ city, line: arc(here, vector(city)) }))
          : [];
      }
      shown = next;
      const over = next.cities.find((c) => c.id === next.over);
      aim = over ? over.lon * RAD : null;
      again();
    },
    stop() {
      cancelAnimationFrame(frame);
      seen = false;
      sight.disconnect();
      size.disconnect();
      daylight.removeEventListener("change", redress);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    },
  };
}
