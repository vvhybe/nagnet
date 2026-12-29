import { execFileSync, spawn } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { chromium, type Page } from "@playwright/test";

/*
 * A home whose faults are real: `pnpm build && pnpm trial:home`, or with names of trials after it. Each trial gets a
 * network of its own from Linux, with a device, a cable, a router and a small internet (internet.ts) at the other
 * end. The page is opened while all is well, then something is broken for real, and what the page says is checked.
 * It needs Linux, `ip`, `tc` and `openssl`, but no root and no Docker, and it leaves nothing behind.
 */

const DEVICE = "192.168.1.50";
const ROUTER = "192.168.1.1";
const PAGE = "https://speed.lab/";
const PICTURES = "test-results/home";
/** Where this site itself stands. */
const SITE = "203.0.113.10";
const OUTSIDE = ["1.1.1.1", "8.8.8.8", SITE, "203.0.113.20"];

type Home = {
  page: Page;
  /** Runs a command on the device's side, or on the router's. */
  device(command: string): void;
  router(command: string): void;
  /** Tells the far side to behave differently: see internet.ts. */
  far(order: string): void;
};
type Trial = (home: Home) => Promise<void>;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
function check(what: string, ok: boolean, seen: unknown) {
  if (!ok) throw new Error(`${what}. Seen: ${JSON.stringify(seen)}`);
}
const headline = (page: Page) => page.getByRole("status").locator("p").first();

/**
 * Breaks the home while the page is open, opens the page again without internet, and mends it. `ask`: the page's own
 * connection stays open, so its watch has nothing to hear, and the visitor asks. `partly`: some of it still works, and
 * nothing is said to be back afterwards.
 */
type Way = { ask?: boolean; partly?: boolean };
const breaks =
  (title: RegExp, harm: (h: Home) => void, mend: (h: Home) => void, { ask, partly }: Way = {}): Trial =>
  async (h) => {
    const { page } = h;
    const log = page.getByRole("log");
    harm(h);
    const broken = Date.now();
    if (ask) {
      await page.locator("#order").fill("where");
      await page.keyboard.press("Enter");
    }
    await headline(page).filter({ hasText: title }).waitFor({ timeout: 45_000 });
    console.log(
      `${NAME}: told after ${((Date.now() - broken) / 1000).toFixed(1)} s: ${await headline(page).innerText()}`,
    );
    await page.screenshot({ path: `${PICTURES}/${NAME}.png`, fullPage: true });

    await page.reload();
    await headline(page).filter({ hasText: title }).waitFor({ timeout: 45_000 });
    console.log(`${NAME}: to a new page: ${await headline(page).innerText()}`);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${PICTURES}/${NAME}-phone.png`, fullPage: true });

    mend(h);
    const mended = Date.now();
    if (ask) {
      await page.locator("#order").fill("where");
      await page.keyboard.press("Enter");
    }
    await headline(page).filter({ hasText: "The line is clear" }).waitFor({ timeout: 45_000 });
    if (!partly) await log.getByText("The line is back after").waitFor();
    console.log(`${NAME}: saw it come back after ${((Date.now() - mended) / 1000).toFixed(1)} s`);
  };

const addresses = (h: Home) => {
  h.device(`ip addr add ${DEVICE}/24 dev c0`);
  h.device(`ip route add default via ${ROUTER}`);
};

/** A line of known speed: 10 ms of delay each way, and a queue that holds `queue` ms of traffic when it is full. */
function shape(h: Home, down: number, up: number, queue: number) {
  const on = (run: (c: string) => void, dev: string, mbit: number) => {
    const burst = Math.max(2, Math.round(mbit / 2)); // KB: what may pass at once must stay small beside the queue
    run(`tc qdisc add dev ${dev} root handle 1: netem delay 10ms limit 100000`);
    run(`tc qdisc add dev ${dev} parent 1:1 handle 2: tbf rate ${mbit}mbit burst ${burst}kb latency ${queue}ms`);
  };
  on(h.router, "r0", down);
  on(h.device, "c0", up);
}

type Told = {
  down: number;
  up: number;
  findings: string[];
};
async function investigate({ page }: Home, during?: () => Promise<void>): Promise<Told> {
  await page.getByRole("button", { name: "Investigate" }).click();
  await during?.();
  await page.getByRole("button", { name: "Investigate again" }).waitFor({ timeout: 60_000 });
  // the digits roll, and are drawn where no text is found: this is what a screen reader hears
  const number = (pane: string) =>
    page
      .locator("section", { has: page.getByRole("heading", { name: pane, exact: true }) })
      .locator("number-flow-react")
      .first()
      .evaluate((e) => Number((e as unknown as { _internals: ElementInternals })._internals.ariaLabel));
  await page.screenshot({ path: `${PICTURES}/${NAME}.png`, fullPage: true });
  return {
    down: await number("Download"),
    up: await number("Upload"),
    findings: await page.locator("[data-finding]").allInnerTexts(),
  };
}
/** What the page shows is rounded: under 10 to one decimal, so 2.05 reads 2.1. */
const near = (v: number, real: number) => v > real * 0.88 && v < real * 1.05 + (real < 10 ? 0.051 : 0);

const TRIALS: Record<string, Trial> = {
  cable: breaks(
    /isn't connected to any network/,
    (h) => h.router("ip link set r0 down"),
    (h) => h.router("ip link set r0 up"),
  ),
  // what a dead DHCP server leaves behind: the link is up, with only the IPv6 address a device gives itself
  address: breaks(/gave this device no address/, (h) => h.device("ip -4 addr flush dev c0"), addresses),
  "no-address-at-all": breaks(/isn't connected to any network/, (h) => h.device("ip addr flush dev c0"), addresses),
  router: breaks(
    /Your router stopped answering/,
    (h) => h.router("ip addr flush dev r0"),
    (h) => h.router(`ip addr add ${ROUTER}/24 dev r0`),
  ),
  provider: breaks(
    /Your router answers\. The internet behind it doesn't/,
    (h) => OUTSIDE.forEach((ip) => h.router(`ip addr del ${ip}/32 dev lo`)),
    (h) => OUTSIDE.forEach((ip) => h.router(`ip addr add ${ip}/32 dev lo`)),
  ),
  names: breaks(
    /Looking up names doesn't/,
    (h) => h.far("names off"),
    (h) => h.far("names on"),
    { ask: true },
  ),
  // the router knows that its line is down, and says so at once. Connections that were open don't hear of it, and wait
  "provider-told": breaks(
    /Your router answers\. The internet behind it doesn't|Something turns every question away/,
    (h) => {
      h.router("sh -c 'echo 1 > /proc/sys/net/ipv4/ip_forward; echo 0 > /proc/sys/net/ipv4/icmp_ratelimit'");
      OUTSIDE.forEach((ip) => h.router(`ip addr del ${ip}/32 dev lo`));
    },
    (h) => OUTSIDE.forEach((ip) => h.router(`ip addr add ${ip}/32 dev lo`)),
  ),
  // hotel wifi: whatever is asked for, a login page answers, with papers that aren't the site's
  gate: breaks(
    /Something turns every question away/,
    (h) => h.far("gate on"),
    (h) => h.far("gate off"),
  ),
  door: breaks(
    /Something turns every question away/,
    (h) => h.far("door shut"),
    (h) => h.far("door open"),
  ),
  // the computer is carried to another network, whose line is dead: the router at home has nothing to do with it
  elsewhere: breaks(
    /The break is at your router or beyond it/,
    (h) => {
      h.router("ip link set r0 down");
      OUTSIDE.forEach((ip) => h.router(`ip addr del ${ip}/32 dev lo`));
      h.router(`ip addr del ${ROUTER}/24 dev r0`);
      h.router("ip addr add 10.9.8.1/24 dev r0");
      h.device("ip addr flush dev c0");
      h.device("sleep 3");
      h.router("ip link set r0 up");
      h.device("ip addr add 10.9.8.50/24 dev c0");
      h.device("ip route add default via 10.9.8.1");
    },
    (h) => {
      OUTSIDE.forEach((ip) => h.router(`ip addr add ${ip}/32 dev lo`));
      h.router(`ip addr add ${ROUTER}/24 dev r0`);
      h.device("ip addr flush dev c0");
      addresses(h);
    },
  ),
  // a network that lets this site through, and nothing else that is asked
  few: breaks(
    /Only a few places answer/,
    (h) => OUTSIDE.filter((ip) => ip !== SITE).forEach((ip) => h.router(`ip addr del ${ip}/32 dev lo`)),
    (h) => OUTSIDE.filter((ip) => ip !== SITE).forEach((ip) => h.router(`ip addr add ${ip}/32 dev lo`)),
    { ask: true, partly: true },
  ),

  async speed(h) {
    shape(h, 50, 20, 20);
    const t = await investigate(h);
    console.log(`speed: a line of 50 down and 20 up reads ${t.down} and ${t.up}`);
    check("download is close to the line's", near(t.down, 50), t);
    check("upload is close to the line's", near(t.up, 20), t);
    check("a calm line is called calm", t.findings.includes("Stays calm when busy"), t);
    check("no freeze is made up", !t.findings.some((f) => /froze/.test(f)), t);
  },
  async slow(h) {
    shape(h, 2, 0.5, 100);
    const t = await investigate(h);
    console.log(`slow: a line of 2 down and 0.5 up reads ${t.down} and ${t.up}`);
    check("download is close to the line's", near(t.down, 2), t);
    check("upload is close to the line's", t.up > 0.35 && t.up < 0.6, t);
    check("a line that is merely slow isn't called frozen", !t.findings.some((f) => /froze/.test(f)), t);
  },
  async choke(h) {
    shape(h, 30, 10, 400);
    const t = await investigate(h);
    check(
      "a line with a long queue is said to choke",
      t.findings.some((f) => /The line chokes/.test(f)),
      t,
    );
  },
  async freeze(h) {
    shape(h, 50, 20, 30);
    const t = await investigate(h, async () => {
      await headline(h.page).filter({ hasText: "Filling the way down" }).waitFor({ timeout: 20_000 });
      await wait(3000);
      h.router(`ip route add blackhole ${DEVICE}/32`);
      await wait(2000);
      h.router(`ip route del blackhole ${DEVICE}/32`);
    });
    check("one cut of 2 s is one freeze", t.findings.includes("The line froze during the test"), t);
  },
};

// ---- the machinery

const NAME = process.argv[2] === "--inside" ? process.argv[3] : "";
if (NAME) await inside(NAME);
else await all(process.argv.slice(2));

/** Each trial in a process with a network of its own, a few at a time: each has a browser. */
async function all(chosen: string[]) {
  const left = chosen.length ? chosen : Object.keys(TRIALS);
  const unknown = left.filter((t) => !TRIALS[t]);
  if (unknown.length)
    throw new Error(`no such trial: ${unknown.join(", ")}. There are: ${Object.keys(TRIALS).join(", ")}`);
  mkdirSync(PICTURES, { recursive: true });
  const cert = mkdtempSync(join(tmpdir(), "speed-lab-"));
  const make = ["req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1", "-nodes", "-days", "2"];
  for (const whose of ["", "gate-"]) {
    const where = ["-keyout", `${cert}/${whose}key.pem`, "-out", `${cert}/${whose}cert.pem`, "-subj", "/CN=speed.lab"];
    execFileSync("openssl", [...make, ...where], { stdio: "ignore" });
  }

  const failed: string[] = [];
  const next = async () => {
    for (let name = left.shift(); name; name = left.shift()) {
      const args = ["-Urnm", "--fork", "--kill-child", process.execPath, "lab/home.ts", "--inside", name, cert];
      const run = spawn("unshare", args, { stdio: ["ignore", "inherit", "inherit"] });
      const code = await new Promise((r) => run.on("exit", r));
      console.log(`${code === 0 ? "ok    " : "FAILED"} ${name}`);
      if (code !== 0) failed.push(name);
    }
  };
  await Promise.all([next(), next(), next(), next(), next()]);
  rmSync(cert, { recursive: true });
  if (failed.length) {
    console.log(`failed: ${failed.join(", ")}`);
    process.exit(1);
  }
}

async function inside(name: string) {
  const sh = (command: string) => void execFileSync("sh", ["-c", command], { stdio: ["ignore", "ignore", "inherit"] });
  // this network's own name server, not the computer's
  sh("mount -t tmpfs none /run/systemd/resolve");
  writeFileSync("/run/systemd/resolve/stub-resolv.conf", `nameserver ${ROUTER}\n`);
  sh("ip link set lo up");

  // the far side: started first and held, so that it can take its addresses before it listens on them
  const far = spawn(
    "unshare",
    ["-n", "sh", "-c", `read go; exec "${process.execPath}" lab/internet.ts dist "$0"`, process.argv[4]],
    {
      stdio: ["pipe", "pipe", "inherit"],
    },
  );
  await wait(300);
  const device = sh;
  const router = (command: string) => sh(`nsenter -t ${far.pid} -n ${command}`);
  device(`ip link add c0 type veth peer name r0`);
  device(`ip link set r0 netns ${far.pid}`);
  router("ip link set lo up");
  router(`ip addr add ${ROUTER}/24 dev r0`);
  for (const ip of OUTSIDE) router(`ip addr add ${ip}/32 dev lo`);
  router("ip link set r0 up");
  device("ip link set c0 up");
  const ready = new Promise((r) => createInterface({ input: far.stdout }).once("line", r));
  far.stdin.write("go\n");
  await ready;

  // this internet's papers are believed, and nobody else's: a login page has to fail as it would outside
  const key = new X509Certificate(readFileSync(`${process.argv[4]}/cert.pem`)).publicKey;
  const print = createHash("sha256")
    .update(key.export({ type: "spki", format: "der" }))
    .digest("base64");
  const args = [`--ignore-certificate-errors-spki-list=${print}`];
  const browser = await chromium.launch({ channel: "chromium", args });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["local-network-access"],
  });
  const page = await context.newPage();
  const home: Home = {
    page,
    device,
    router,
    far: (order) => void far.stdin.write(`${order}\n`),
  };
  let code = 0;
  try {
    addresses(home);
    await wait(500);
    // a network this young may still announce itself while the page loads, and the browser drops what it was fetching
    await page.goto(PAGE).catch(() => page.goto(PAGE));
    await headline(page).filter({ hasText: "The line is clear" }).waitFor({ timeout: 20_000 });
    await page.getByText("Works offline").waitFor({ timeout: 20_000 });
    await page.getByRole("log").getByText(`Router ${ROUTER} answered`).waitFor();
    await wait(2000);
    await TRIALS[name](home);
  } catch (e) {
    code = 1;
    console.log(`${name}: ${e instanceof Error ? e.message : String(e)}`);
    console.log(
      (
        await page
          .getByRole("log")
          .innerText()
          .catch(() => "")
      )
        .split("\n")
        .slice(-24)
        .join("\n"),
    );
    await page.screenshot({ path: `${PICTURES}/${name}-failed.png`, fullPage: true }).catch(() => {});
  }
  await browser.close();
  far.kill();
  process.exit(code);
}
