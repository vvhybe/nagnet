import { networkInterfaces } from "node:os";
import { createInterface } from "node:readline";
import { createServer } from "vite";
import { buildLab, openLab } from "./lab.ts";

/*
 * The trial on a phone: `pnpm trial:phone`. It serves the page and the line at this PC's address in the home network,
 * for as long as it runs, and spoils the line on request. Anyone on that network can read
 * the relay's password in desk.json, as the phone does; the relay reaches nothing but itself. Stop it when done.
 */

const address =
  process.argv[2] ??
  Object.values(networkInterfaces())
    .flat()
    .find((a) => a && a.family === "IPv4" && !a.internal && /^(192\.168|10)\./.test(a.address))?.address;
if (!address) throw new Error("no address in a home network; give one: pnpm trial:phone 192.168.1.20");

await buildLab();
const lab = await openLab("phone", address);
const server = await createServer({
  mode: "lab",
  logLevel: "error",
  cacheDir: "node_modules/.vite-lab-phone",
  server: { host: address, port: 4181, hmr: false },
  define: {
    "import.meta.env.VITE_BEAT": JSON.stringify(lab.beat),
    "import.meta.env.VITE_FILES": JSON.stringify(lab.files),
  },
});
await server.listen();

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const orders: Record<string, [string, () => Promise<unknown>]> = {
  c: ["clean", () => lab.fault({ kind: "clean" })],
  l: ["8% of packets lost", () => lab.fault({ kind: "loss", percent: 8 })],
  x: [
    "two cuts of 1.5 s: one in 10 s, one in 45 s",
    async () => {
      await wait(10_000);
      await lab.cut(1500);
      await wait(33_500);
      await lab.cut(1500);
    },
  ],
};

console.log(`On the phone: http://${address}:4181\n`);
for (const [key, [what]] of Object.entries(orders)) console.log(`  ${key}  ${what}`);
console.log("  q  stop\n");

const lines = createInterface({ input: process.stdin });
lines.on("line", (line) => {
  const key = line.trim();
  if (key === "q") return lines.close();
  const order = orders[key];
  if (!order) return console.log("c, l, x or q");
  console.log(`${order[0]}…`);
  order[1]().then(
    () => console.log(`${order[0]}: done`),
    (e: Error) => console.log(e.message),
  );
});
lines.on("close", async () => {
  await Promise.all([lab.down(), server.close()]);
  process.exit(0);
});
process.on("SIGINT", () => lines.close());
