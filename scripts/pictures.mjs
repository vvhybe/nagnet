// Draws the pictures that come from others: the icon in the sizes phones ask for, from public/icon.svg, and
// public/card.png, which a shared link shows, from src/app.ts. Run it again when either changes: pnpm pictures
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import { APP, SEARCH } from "../src/app.ts";

const { resolve } = createRequire(import.meta.url);
const face = readFileSync(resolve("@fontsource-variable/funnel-display/files/funnel-display-latin-wght-normal.woff2"));
const icon = readFileSync("public/icon.svg", "utf8");
const safe = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");

const card = `<!doctype html><style>
  @font-face{font-family:Display;font-weight:300 900;src:url(data:font/woff2;base64,${face.toString("base64")})}
  body{margin:0;box-sizing:border-box;width:1200px;height:630px;padding:72px 80px;background:#070708;color:#ecebe6;font-family:Display;display:flex;flex-direction:column}
  header{display:flex;align-items:center;gap:22px;font-size:38px;font-weight:600}
  header svg{width:64px;height:64px;border:1px solid #2a2a28;border-radius:14px}
  header span{margin-left:auto;font-size:26px;font-weight:400;color:#8d8c88}
  h1{margin:auto 0 0;font-size:88px;line-height:1.03;font-weight:500;letter-spacing:-.03em;text-wrap:balance}
  p{margin:28px 0 0;font-size:32px;line-height:1.3;color:#8d8c88;text-wrap:balance}
</style><header>${icon}vvhybe ${safe(APP.name)}<span>${new URL(APP.url).host}</span></header><h1>${safe(SEARCH.title)}</h1><p>${safe(APP.line)}</p>`;

const browser = await chromium.launch();
const draw = async (html, width, height, file) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
};
const square = (n) =>
  `<!doctype html><style>body{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${icon}`;
await Promise.all([
  draw(square(192), 192, 192, "public/icon-192.png"),
  draw(square(512), 512, 512, "public/icon-512.png"),
  draw(card, 1200, 630, "public/card.png"),
]);
await browser.close();
