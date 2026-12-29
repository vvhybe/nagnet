import { createSocket } from "node:dgram";
import { readFileSync } from "node:fs";
import { createServer as createHttp } from "node:http";
import { createServer as createHttps } from "node:https";
import { createInterface } from "node:readline";
import { filesOf } from "../scripts/files.mjs";

/*
 * A small internet, and the router in front of it, for home.ts. It runs in a network of its own that has the
 * addresses of the places the app asks, so the app runs exactly as built and still talks to nobody outside.
 * It takes orders on its input: "names off", when its name server falls silent, "gate on", when a login page answers in
 * everybody's place, "door shut", when every question is turned away, and the opposites.
 */

const [folder, cert] = process.argv.slice(2);
export const PAGE = { name: "speed.lab", ip: "203.0.113.10" };
const ROUTER = "192.168.1.1";

let namesOn = true;
createInterface({ input: process.stdin }).on("line", (order) => {
  if (order.startsWith("names")) namesOn = order === "names on";
  if (order.startsWith("gate")) outside.setSecureContext(papers(order === "gate on" ? "gate-" : ""));
  if (order === "door shut") outside.close();
  if (order === "door open") outside.listen(443, "0.0.0.0");
  // whoever was let in before is not known any more
  if (!order.startsWith("names")) outside.closeAllConnections();
});

// ---- the name server, on the router: everything exists, and only in the old protocol
const ADDRESS: Record<string, string> = {
  [PAGE.name]: PAGE.ip,
  "cloudflare-dns.com": "1.1.1.1",
  "dns.google": "8.8.8.8",
};
const names = createSocket("udp4");
names.on("message", (ask, from) => {
  if (!namesOn) return;
  let at = 12;
  const labels: string[] = [];
  while (ask[at]) {
    labels.push(ask.toString("latin1", at + 1, at + 1 + ask[at]));
    at += ask[at] + 1;
  }
  const wantsV4 = ask.readUInt16BE(at + 1) === 1;
  const ip = ADDRESS[labels.join(".").toLowerCase()] ?? "203.0.113.20";
  const head = Buffer.from([ask[0], ask[1], 0x81, 0x80, 0, 1, 0, wantsV4 ? 1 : 0, 0, 0, 0, 0]);
  const answer = Buffer.from([0xc0, 12, 0, 1, 0, 1, 0, 0, 0, 0, 0, 4, ...ip.split(".").map(Number)]);
  names.send(Buffer.concat([head, ask.subarray(12, at + 5), ...(wantsV4 ? [answer] : [])]), from.port, from.address);
});
names.bind(53, ROUTER);

// ---- the router's own page
createHttp((_, res) => res.end("router")).listen(80, ROUTER);

// ---- everything else
const page = filesOf(folder);
const chunk = Buffer.alloc(1 << 16, 7);
const open = { "access-control-allow-origin": "*", "timing-allow-origin": "*", "cache-control": "no-store" };
const papers = (whose: string) => ({
  key: readFileSync(`${cert}/${whose}key.pem`),
  cert: readFileSync(`${cert}/${whose}cert.pem`),
});
const outside = createHttps(papers(""), (req, res) => {
  if (req.headers.host === PAGE.name) return page(req, res);
  const url = new URL(req.url!, "https://here");
  if (url.pathname === "/__down") {
    let left = Number(url.searchParams.get("bytes"));
    res.writeHead(200, { ...open, "content-length": left });
    const pour = () => {
      while (left > 0 && !res.destroyed) {
        const part = chunk.subarray(0, Math.min(left, chunk.length));
        left -= part.length;
        if (!res.write(part)) return void res.once("drain", pour);
      }
      res.end();
    };
    return pour();
  }
  if (url.pathname === "/__up")
    return void req.on("data", () => {}).on("end", () => res.writeHead(200, open).end("ok"));
  if (url.pathname === "/cdn-cgi/trace")
    return void res
      .writeHead(200, open)
      .end("ip=203.0.113.7\nloc=MA\ncolo=CMN\nhttp=http/1.1\ntls=TLSv1.3\nwarp=off\ngateway=off\nkex=X25519\n");
  if (["/resolve", "/dns-query"].includes(url.pathname)) return void res.writeHead(200, open).end('{"Status":0}');
  res.writeHead(200).end();
});
outside.listen(443, "0.0.0.0", () => console.log("ready"));
