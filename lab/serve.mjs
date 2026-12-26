// What the lab's container runs: coturn, the light watch's tiny file on 8081, and the big files with desk.json on 8080.
// Two ports, because a browser opens six connections at most to one address.
import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";

const ip = Object.values(networkInterfaces())
  .flat()
  .find((a) => a.family === "IPv4" && !a.internal).address;
// the relay as the browser reaches it, told by lab.ts once the container's ports are known
let relayPass = null;

const relay = spawn(
  "turnserver",
  [
    ...["-n", "--log-file=stdout", "--simple-log", "--no-cli", "--no-tls", "--no-dtls", "--no-tcp", "--fingerprint"],
    ...["--lt-cred-mech", "--user=lab:lab", "--realm=lab", `--listening-ip=${ip}`, `--relay-ip=${ip}`],
    ...["--listening-port=3478", "--min-port=49152", "--max-port=50151"],
  ],
  { stdio: ["ignore", "ignore", "inherit"] },
);
relay.on("exit", (code) => process.exit(code ?? 1));

const open = { "access-control-allow-origin": "*", "timing-allow-origin": "*", "cache-control": "no-store" };
let sent = 0;

createServer((req, res) => {
  res.writeHead(200, { ...open, "content-type": "text/plain", "content-length": 1 }).end("1");
}).listen(8081);

createServer((req, res) => {
  const path = new URL(req.url, "http://lab").pathname;
  const json = (body) => res.writeHead(200, { ...open, "content-type": "application/json" }).end(JSON.stringify(body));
  if (path === "/desk.json") {
    return json({ relay: relayPass && { ...relayPass, until: Date.now() + 1_200_000 }, download: true });
  }
  if (path === "/desk" && req.method === "PUT") {
    return req.on("data", (body) => (relayPass = JSON.parse(body))).on("end", () => json({}));
  }
  if (path === "/sent") return json({ sent });
  if (!/^\/load-[1-4]\.bin$/.test(path)) return res.writeHead(404, open).end();
  res.writeHead(200, { ...open, "content-type": "application/octet-stream", "content-length": 26214400 });
  const file = createReadStream(`.${path}`);
  const before = res.socket.bytesWritten;
  const socket = res.socket;
  let counted = false;
  const count = () => {
    if (!counted) sent += socket.bytesWritten - before;
    counted = true;
  };
  res.on("finish", count).on("close", () => (count(), file.destroy()));
  file.pipe(res);
}).listen(8080);

for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => (relay.kill(), process.exit(0)));
