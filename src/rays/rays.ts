/*
 * Particle Rays, from React Bits: https://reactbits.dev/backgrounds/particle-rays
 * Copyright (c) 2026 David Haz. MIT + Commons Clause, not this repository's licence:
 * see LICENSE.md in this folder.
 * Changed here: no longer a React component. What it shows is told from outside and eases there; it goes to sleep, and
 * it does less, or stands still, on a computer that can't keep up.
 */
import { beamFragment, dustFragment, dustVertex, MAX_WAVES, screenVertex } from "./shaders";

export type Glow = {
  /** Of the light, and of what drifts in it. */
  color: string;
  dust: string;
  intensity: number;
  length: number;
  spread: number;
  /** Where on the upper edge it comes from, 0 to 1, and how far it leans, in degrees. */
  from: number;
  lean: number;
  /** How lively it is by itself. */
  speed: number;
  /** How fast the dust falls, in heights per second. Below zero it rises. */
  rush: number;
  /** For a light ground. */
  paper: boolean;
};
export type Rays = {
  glow: (next: Glow) => void;
  /** A ring that runs down from the source. */
  ripple: (strength: number) => void;
  /** Lets it in again, from above. */
  dawn: () => void;
  stop: () => void;
};

const RAYS = 12;
const HOVER = 0.16;
const DAWN_S = 1.6;
const MOST_PIXELS = 2_200_000;
/** Dust for a large window. A small one gets its share. */
const DUST = 15_000;
const LARGE = 1_300_000;
/** With nobody there for this long, it stands still until somebody is. */
const ASLEEP_MS = 60_000;
/** At rest thirty pictures a second will do. */
const CALM_MS = 30;
const BRISK_MS = 12;
/** So many frames are watched at a time. When most of them took this long, the computer has better things to do. */
const WATCHED = 40;
const SLOW_MS = 42;

type Drawing = { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

function draw(gl: WebGL2RenderingContext, vertex: string, fragment: string): Drawing | null {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.error("rays:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  const u: Drawing["u"] = {};
  for (let i = 0; i < (gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number); i++) {
    const { name } = gl.getActiveUniform(program, i)!;
    u[name.replace("[0]", "")] = gl.getUniformLocation(program, name);
  }
  return { program, u };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Everything that eases, as numbers. */
const EASED = ["intensity", "length", "spread", "from", "lean", "speed", "rush"] as const;
type Eased = Record<(typeof EASED)[number], number> & { color: number[]; dust: number[] };
const numbersOf = (g: Glow): Eased => ({ ...g, color: rgb(g.color), dust: rgb(g.dust) });

/** Null where it can't be drawn: the page has a painted light for that (globals.css). */
export function shine(canvas: HTMLCanvasElement, first: Glow): Rays | null {
  const gl = canvas.getContext("webgl2", {
    ...{ alpha: true, antialias: false, depth: false, stencil: false },
    ...{ failIfMajorPerformanceCaveat: true, powerPreference: "low-power" },
  });
  if (!gl) return null;
  const beam = draw(gl, screenVertex, beamFragment);
  const dust = draw(gl, dustVertex, dustFragment);
  if (!beam || !dust) return null;

  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = { x: 0, y: 0, toX: 0, toY: 0, there: false, strength: 0 };
  const rotation = new Float32Array(4);
  const waves = new Float32Array(MAX_WAVES * 4);
  let waveCount = 0;
  let goal = first;
  let now = numbersOf(first);
  /** 0: all of it. 1: half the dust, fewer pixels. 2: a picture, drawn anew only when the line changes. */
  let effort = drawnByProcessor(gl) ? 2 : 0;
  let slow = 0;
  let watched = 0;
  let visible = true;
  let lost = false;
  let resized = true;
  let raf = 0;
  let last = 0;
  let before = 0;
  let awakeUntil = performance.now() + ASLEEP_MS;
  let time = 7;
  let clock = 0;
  let fallen = 0;
  let reveal = still.matches || effort === 2 ? 1 : 0;

  const moves = () => !still.matches && effort < 2;
  const hidden = () => !visible || document.hidden || lost;

  const wave = (x: number, y: number, strength: number) => {
    if (!moves() || hidden()) return;
    if (waveCount === MAX_WAVES) {
      waves.copyWithin(0, 4);
      waveCount--;
    }
    waves.set([x, y, 0, strength], waveCount++ * 4);
  };
  const ripple = (strength: number) => {
    if (performance.now() > awakeUntil) return;
    const lean = (now.lean * Math.PI) / 180;
    const down = 0.05 * now.length;
    wave((now.from * canvas.width) / canvas.height + Math.sin(lean) * down, Math.cos(lean) * down, strength);
    wake();
  };

  function fit() {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return false;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(MOST_PIXELS / (w * h))) * (effort ? 0.7 : 1);
    canvas.width = Math.max(1, Math.round(w * ratio));
    canvas.height = Math.max(1, Math.round(h * ratio));
    gl!.viewport(0, 0, canvas.width, canvas.height);
    resized = false;
    return true;
  }

  /** Lets go of what it can't afford. */
  function keepPace(took: number) {
    if (took > 400) return; // the tab was away
    watched++;
    if (took > SLOW_MS) slow++;
    if (watched < WATCHED) return;
    if (slow > WATCHED / 2) {
      effort++;
      resized = true;
      if (effort === 2) [reveal, waveCount, pointer.strength] = [1, 0, 0];
    }
    slow = watched = 0;
  }

  function advance(dt: number) {
    const near = 1 - Math.exp(-dt * 3.2);
    const to = numbersOf(goal);
    for (const k of EASED) now[k] += (to[k] - now[k]) * near;
    for (const k of ["color", "dust"] as const) now[k] = now[k].map((v, i) => v + (to[k][i] - v) * near);
    clock += dt;
    time += dt * now.speed;
    fallen += dt * now.rush;
    const follow = 1 - Math.exp(-dt * 22);
    pointer.x += (pointer.toX - pointer.x) * follow;
    pointer.y += (pointer.toY - pointer.y) * follow;
    const hover = pointer.there ? 1 : 0;
    pointer.strength += (hover - pointer.strength) * (1 - Math.exp(-dt * (hover ? 18 : 10)));
    for (let i = 0; i < waveCount; i++) waves[i * 4 + 2] += dt;
    while (waveCount && waves[2] > 2.2) {
      waves.copyWithin(0, 4);
      waveCount--;
    }
    const was = reveal;
    reveal = Math.min(1, reveal + dt / DAWN_S);
    if (was < 0.46 && reveal >= 0.46) ripple(1);
  }

  function paint() {
    const aspect = canvas.width / canvas.height;
    const lean = (now.lean * Math.PI) / 180;
    rotation.set([Math.cos(lean), -Math.sin(lean), Math.sin(lean), Math.cos(lean)]);
    const load = ({ program, u }: Drawing) => {
      gl!.useProgram(program);
      gl!.uniform2f(u.resolution, canvas.width, canvas.height);
      gl!.uniform2f(u.source, now.from * aspect, 0);
      gl!.uniformMatrix2fv(u.rotation, false, rotation);
      gl!.uniform2f(u.scale, now.spread * Math.min(1, Math.max(0.46, aspect)), Math.max(0.01, now.length));
      gl!.uniform1f(u.time, time);
      gl!.uniform1f(u.reveal, reveal);
      gl!.uniform1f(u.rays, RAYS);
      gl!.uniform1f(u.intensity, Math.max(0, now.intensity));
      gl!.uniform3fv(u.tint, now.color);
      gl!.uniform1i(u.light, Number(goal.paper));
      gl!.uniform1i(u.waveCount, waveCount);
      if (waveCount) gl!.uniform4fv(u.waves, waves);
    };
    gl!.disable(gl!.BLEND);
    load(beam!);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, goal.paper ? gl!.ONE_MINUS_SRC_ALPHA : gl!.ONE);
    const { u } = dust!;
    load(dust!);
    gl!.uniform3fv(u.dustColor, now.dust);
    gl!.uniform1f(u.size, 1);
    gl!.uniform1f(u.clock, clock);
    gl!.uniform1f(u.fallen, fallen);
    gl!.uniform1f(u.rush, moves() ? now.rush : 0);
    gl!.uniform4f(u.pointer, pointer.x * aspect, pointer.y, HOVER * Math.min(1, aspect), pointer.strength);
    const share = Math.min(1, Math.max(0.4, (canvas.clientWidth * canvas.clientHeight) / LARGE));
    gl!.drawArraysInstanced(gl!.TRIANGLE_STRIP, 0, 4, Math.round((DUST * share) / (effort ? 2 : 1)));
  }

  function frame(at: number) {
    raf = 0;
    if (hidden()) return;
    if (!moves()) {
      if (resized && !fit()) return;
      now = numbersOf(goal);
      return paint();
    }
    raf = requestAnimationFrame(frame);
    if (before) keepPace(at - before);
    before = at;
    const brisk = reveal < 1 || pointer.strength > 0.01 || Math.abs(now.rush) > 0.01;
    if (at - last < (brisk ? BRISK_MS : CALM_MS)) return;
    if (resized && !fit()) return;
    advance(Math.min(0.05, Math.max(0, (at - last) / 1000)));
    last = at;
    paint();
    if (at > awakeUntil) rest();
  }
  const rest = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  function wake() {
    if (raf || hidden()) return;
    last = performance.now();
    before = 0;
    raf = requestAnimationFrame(frame);
  }
  const stay = () => {
    awakeUntil = performance.now() + ASLEEP_MS;
    wake();
  };

  const leave = () => (pointer.there = false);
  const move = (e: PointerEvent) => {
    stay();
    if (hidden() || !moves()) return;
    const box = canvas.getBoundingClientRect();
    const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return void leave();
    if (!pointer.there) [pointer.x, pointer.y] = [x, y];
    [pointer.toX, pointer.toY, pointer.there] = [x, y, true];
    if (e.type === "pointerdown" && e.button === 0) wave((x * box.width) / box.height, y, 0.8);
  };
  const size = new ResizeObserver(() => {
    resized = true;
    wake();
  });
  size.observe(canvas);
  const sight = new IntersectionObserver((all) => {
    visible = all.some((e) => e.isIntersecting);
    if (!visible) leave();
    wake();
  });
  sight.observe(canvas);

  const events = new AbortController();
  const o = { passive: true, signal: events.signal };
  window.addEventListener("pointermove", move, o);
  window.addEventListener("pointerdown", move, o);
  window.addEventListener("pointerup", (e) => e.pointerType !== "mouse" && leave(), o);
  window.addEventListener("pointercancel", leave, o);
  window.addEventListener("blur", leave, o);
  window.addEventListener("keydown", stay, o);
  window.addEventListener("scroll", () => (leave(), stay()), o);
  document.documentElement.addEventListener("pointerleave", leave, o);
  document.addEventListener("visibilitychange", stay, o);
  still.addEventListener("change", stay, o);
  // it isn't built again: the painted light takes over
  canvas.addEventListener("webglcontextlost", () => {
    lost = true;
    delete canvas.dataset.on;
  });
  canvas.dataset.on = "";
  wake();

  return {
    glow(next) {
      // a picture shows no pace: in a test that changes all the time, and drawing would cost what is being measured
      const unseen = (k: keyof Glow) => !moves() && (k === "rush" || k === "speed");
      const same = (Object.keys(next) as (keyof Glow)[]).every((k) => next[k] === goal[k] || unseen(k));
      goal = next;
      if (!same) stay();
    },
    ripple,
    dawn() {
      if (moves()) reveal = 0;
      stay();
    },
    stop() {
      events.abort();
      size.disconnect();
      sight.disconnect();
      rest();
      if (lost) return;
      gl.deleteProgram(beam.program);
      gl.deleteProgram(dust.program);
    },
  };
}

/** Some browsers draw this without a graphics card, on the processor that is needed for the measuring. */
function drawnByProcessor(gl: WebGL2RenderingContext) {
  const known = gl.getExtension("WEBGL_debug_renderer_info");
  const by = String(gl.getParameter(known ? known.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(by);
}
