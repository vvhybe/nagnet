// Draws the pictures in public/: the icon from src/mark.ts, and card.png, which a shared link shows, from src/site.ts as
// well: pnpm card. Again after a change of either.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import { tile } from "../src/mark.ts";
import { SITE } from "../src/site.ts";

const { resolve } = createRequire(import.meta.url);
const font = (name, file) =>
  `@font-face{font-family:"${name}";font-weight:300 900;src:url(data:font/woff2;base64,${readFileSync(
    resolve(`@fontsource-variable/${file}`),
  ).toString("base64")})}`;
const icon = tile("lit", 0);
const NIGHT = {
  ground: "#070708",
  ink: "#ecebe6",
  dim: "#8d8c87",
  edge: "#2a2a2e",
  signal: "#4a7cff",
  alarm: "#ff4b3e",
};

// the way to the internet, broken behind the third stop
const stops = [120, 360, 600, 840, 1080];
const line = `<svg width="1200" height="150" viewBox="0 0 1200 150" fill="none">
  <path d="M120 100H360L600 60" stroke="${NIGHT.signal}" stroke-width="14" stroke-linecap="round" style="filter:drop-shadow(0 0 14px ${NIGHT.signal})"/>
  <path d="M640 60H690" stroke="${NIGHT.signal}" stroke-width="14" stroke-linecap="round" style="filter:drop-shadow(0 0 14px ${NIGHT.signal})"/>
  <path d="M750 60H840L1080 60" stroke="${NIGHT.edge}" stroke-width="5" stroke-dasharray="3 13" stroke-linecap="round"/>
  <path d="m706 46 28 28m0-28-28 28" stroke="${NIGHT.alarm}" stroke-width="8" stroke-linecap="round" style="filter:drop-shadow(0 0 12px ${NIGHT.alarm})"/>
  ${stops.map((x, i) => `<circle cx="${x}" cy="${i < 2 ? 100 : 60}" r="25" fill="${NIGHT.ground}" stroke="${i < 3 ? NIGHT.signal : NIGHT.edge}" stroke-width="4"/>`).join("")}
</svg>`;
const html = `<!doctype html><style>
  ${font("Display", "funnel-display/files/funnel-display-latin-wght-normal.woff2")}
  body{margin:0;width:1200px;height:630px;background:${NIGHT.ground};color:${NIGHT.ink};font-family:Display;position:relative;overflow:hidden}
  body::before{content:"";position:absolute;inset:0;background:linear-gradient(#ffffff0b 1px,transparent 1px) 0 0/42px 42px,linear-gradient(90deg,#ffffff0b 1px,transparent 1px) 0 0/42px 42px;mask:radial-gradient(75% 90% at 50% 60%,#000 30%,transparent)}
  header{position:absolute;left:80px;top:64px;display:flex;align-items:center;gap:20px;font-size:38px;font-weight:600}
  header svg{box-sizing:border-box;width:60px;height:60px;border:1px solid ${NIGHT.edge};border-radius:14px}
  h1{position:absolute;left:80px;top:170px;margin:0;width:1000px;font-size:82px;line-height:1.02;font-weight:500;letter-spacing:-.03em;text-wrap:balance}
  main{position:absolute;left:0;top:415px}
  p{position:absolute;right:80px;top:76px;margin:0;font-size:26px;color:${NIGHT.dim}}
</style><header>${icon}${SITE.short}</header><p>${new URL(SITE.url).host}</p><h1>${SITE.title}</h1><main>${line}</main>`;

writeFileSync("public/icon.svg", `${tile()}\n`);
const browser = await chromium.launch();
for (const [file, size, corner] of [
  ["icon-192", 192, 10],
  ["icon-512", 512, 10],
  ["icon-full", 512, 0],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>body{margin:0;background:none}svg{display:block}</style>${tile("lit", corner)}`);
  await page.screenshot({ path: `public/${file}.png`, omitBackground: true });
  await page.close();
}
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "public/card.png" });
await browser.close();
