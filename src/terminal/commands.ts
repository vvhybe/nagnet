import { ask } from "../clues/ask";
import { hostIn, isHost, lookUp } from "../clues/names";
import { isHome } from "../clues/router";
import { CAUSES } from "../detective/causes";
import { report } from "../detective/report";
import { judge, trace } from "../road/world";
import {
  alerts,
  askAround,
  askElsewhere,
  checkRoad,
  checkRouter,
  clearLines,
  current,
  investigate,
  look,
  remark,
  say,
} from "../session";
import { SITE } from "../site";
import { COMPANIES } from "../status/sources";
import { lasted } from "../watch/line";

/*
 * The terminal's commands. Each does what a button does, or something a button would be too much for.
 */

type Command = { use: string; what: string; run: (args: string[]) => void | Promise<void> };

const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "PTR", "SOA", "CAA", "HTTPS"];
export const COMMANDS: Record<string, Command> = {
  help: {
    use: "help",
    what: "this list",
    run: () => Object.values(COMMANDS).forEach((c) => say(`${c.use}: ${c.what}`)),
  },
  run: { use: "run", what: "the whole investigation, speed test included", run: () => investigate() },
  where: { use: "where", what: "follow the line and find the break", run: async () => void (await look()) },
  why: {
    use: "why",
    what: "every question behind the verdict, and what it could be",
    run() {
      const { where } = current();
      if (!where) return say("Nothing has been looked at yet.");
      where.path.forEach((p) => say(`${p.ask} ${p.told}`));
      say(`${where.title}${where.at ? ` [${where.confidence}]` : ""}.`, where.at ? "bad" : "good");
      if (where.or.length) say(`Most likely: ${CAUSES[where.cause]}`);
      where.or.forEach((other) => say(`Could also be: ${CAUSES[other]}`));
    },
  },
  nag: {
    use: "nag",
    what: "one more word from the detective",
    run() {
      const s = current();
      if (s.kind) return say("You told me to stop nagging. I'm enjoying it more than you are.");
      say(remark(s, Math.floor(Math.random() * 1000)) ?? "Nothing has been looked at yet.");
    },
  },
  router: {
    use: "router [address]",
    what: "knock on your router's door",
    async run([ip]) {
      if (ip && !isHome(ip)) return say(`${ip} isn't an address inside a home network.`, "warn");
      await checkRouter(ip);
    },
  },
  dig: {
    use: "dig <name> [type]",
    what: "look up a name, past your own name server",
    async run([name, type = "A"]) {
      if (!name || !isHost(name)) return say("Give it a name: dig example.com", "warn");
      if (!TYPES.includes(type.toUpperCase())) return say(`Types it knows: ${TYPES.join(", ")}.`, "warn");
      const found = await lookUp(name, type.toUpperCase());
      if (!found) return say("No name server answered.", "bad");
      if (found.status === 3) return say(`${name} doesn't exist.`, "warn");
      if (!found.answers.length) return say(`${name} exists, but has no ${type.toUpperCase()} record.`);
      found.answers.forEach((a) => say(`${a.data}  (for ${lasted(a.TTL * 1000)})`));
      say(`Answered in ${Math.round(found.ms)} ms.`, "good");
    },
  },
  ping: {
    use: "ping <name>",
    what: "ask a site four times how far it is",
    async run([name]) {
      if (!name || !isHost(name)) return say("Give it a name: ping example.com", "warn");
      const all: number[] = [];
      for (let i = 0; i < 5; i++) {
        const { ok, ms } = await ask(`https://${name}/favicon.ico`, { sealed: true, ms: 4000 });
        // the first opens the connection, and is told apart
        say(
          ok ? `${name} ${i ? "answered" : "opened"} in ${Math.round(ms)} ms` : `${name} gave no answer`,
          ok ? "plain" : "bad",
        );
        if (!ok) return;
        if (i) all.push(ms);
      }
      say(`Best ${Math.round(Math.min(...all))} ms. Web answers, so a little more than a real ping.`, "good");
    },
  },
  down: {
    use: "down <site>",
    what: "ask from here and from five places whether a site is up (what you ask is public)",
    async run([site = ""]) {
      const host = hostIn(site);
      if (!host) return say("Give it a site: down example.com", "warn");
      say(`Asking for ${host} from here and from elsewhere.`);
      await askElsewhere(host);
      const { answer, trouble } = current().elsewhere;
      if (trouble || !answer) return say(trouble ?? "No answer.", "warn");
      for (const p of answer.places)
        say(`${p.city}, ${p.country} (${p.network}): ${p.says}${p.ms === null ? "" : ` in ${Math.round(p.ms)} ms`}`);
      const { level, title, detail } = judge(host, answer);
      say(`${title}. ${detail}`, level ? "warn" : "good");
    },
  },
  trace: {
    use: "trace <site>",
    what: "every stop on the way, from a helper at your provider if there is one (what you ask is public)",
    async run([site = ""]) {
      const host = hostIn(site);
      if (!host) return say("Give it a site: trace example.com", "warn");
      say("A page can't trace from your device. Asking the nearest helper that can.");
      const found = await trace(host, current().case.who).catch((e: Error) => e.message);
      if (!found || typeof found === "string") return say(found || "No helper could be reached.", "warn");
      const whose = { provider: "on your provider's network", country: "in your country", far: "far from you" };
      say(`From ${found.from.city}, ${found.from.network}, ${whose[found.near]}:`);
      found.hops.forEach((h, i) =>
        say(
          `${String(i + 1).padStart(2)}  ${h.ip ? `${h.name ?? h.ip}${h.asn ? `  AS${h.asn}` : ""}${h.ms === null ? "" : `  ${h.ms.toFixed(1)} ms`}` : "keeps quiet"}`,
        ),
      );
    },
  },
  bgp: {
    use: "bgp",
    what: "can your line be fooled: hijacked routes, forged names, and who reads along",
    async run() {
      await checkRoad();
      const { who, routes, lookups } = current().case;
      if (who?.prefix) say(`Your block ${who.prefix} is announced by AS${who.asn}.`);
      const told = (is: boolean | null | undefined, yes: string, no: string, neither: string) =>
        say(is ? yes : is === false ? no : neither, is ? "good" : is === false ? "warn" : "plain");
      told(
        routes?.refuses,
        "Hijacked routes: refused.",
        "Hijacked routes: followed.",
        "Hijacked routes: couldn't be told.",
      );
      if (routes?.signed)
        say(
          `Your provider's own addresses: ${{ yes: "signed", no: "not signed", wrong: "signed for another network" }[routes.signed]}.`,
          routes.signed === "yes" ? "good" : "warn",
        );
      told(lookups?.checks, "Forged names: refused.", "Forged names: believed.", "Forged names: couldn't be told.");
      if (lookups?.by.length) say(`Your names are looked up by ${lookups.by.map((b) => b.name).join(", ")}.`);
      if (typeof routes?.hidden === "boolean")
        say(`The names of the sites you open are ${routes.hidden ? "hidden" : "readable"} on the way.`);
    },
  },
  whoami: {
    use: "whoami",
    what: "who the internet thinks you are",
    run() {
      const { who } = current().case;
      if (!who) return say("Nobody has seen you yet: the line hasn't answered.", "warn");
      say(`${who.ip}${who.v6 && who.v6 !== who.ip ? ` and ${who.v6}` : ""}`);
      if (who.provider) say(`${who.provider}, AS${who.asn}, block ${who.prefix}`);
      if (who.hostname) say(who.hostname);
    },
  },
  alerts: {
    use: "alerts",
    what: "everything that is wrong right now, the worst first",
    async run() {
      await askAround();
      const all = alerts(current());
      if (!all.length) return say("Nothing is wrong that anyone admits to.", "good");
      for (const a of all)
        say(`${a.level}: ${a.who}, ${a.title}`, a.level === "info" ? "plain" : a.level === "warning" ? "warn" : "bad");
    },
  },
  status: {
    use: "status [company or kind]",
    what: "what a company says of itself, all of them without a name",
    async run(words) {
      const asked = words.join(" ").toLowerCase();
      const is = (name: string) => name.toLowerCase() === asked;
      // by the company, by a kind of them, by one of its apps, or by what its page is called
      const known = COMPANIES.filter(
        (c) => !asked || [c.name, c.group, ...[...c.apps, ...c.boards].map((x) => x.name)].some(is),
      );
      if (!known.length) return say(`Companies it knows: ${COMPANIES.map((c) => c.name).join(", ")}.`, "warn");
      await askAround();
      const { official } = current().case;
      for (const { name, boards } of known) {
        if (!boards.length) say(`${name}: publishes nothing to read`);
        for (const { name, read, page } of boards) {
          const o = official?.[name];
          say(
            `${name}: ${o ? o.says : read ? "couldn't be read" : `ask ${page}`}`,
            !o ? "plain" : o.health === "ok" ? "good" : "warn",
          );
          if (asked)
            o?.incidents.forEach((i) => say(`${i.since ? `${new Date(i.since).toLocaleString()}: ` : ""}${i.title}`));
        }
      }
    },
  },
  history: {
    use: "history",
    what: "past outages in this browser",
    run() {
      const { outages } = current().history;
      if (!outages.length) return say("No outage on record.", "good");
      outages
        .slice(-10)
        .forEach((o) =>
          say(`${new Date(o.from).toLocaleString()}, for ${lasted((o.to ?? o.from) - o.from)}: ${o.title}`),
        );
    },
  },
  report: {
    use: "report",
    what: "the case in plain text, for your provider",
    run() {
      const s = current();
      report(s.case, s.where, s.findings, SITE.full)
        .split("\n")
        .forEach((l) => say(l || " "));
    },
  },
  clear: { use: "clear", what: "empty this screen", run: clearLines },
};

export async function order(input: string) {
  const [name, ...args] = input.trim().split(/\s+/);
  if (!name) return;
  say(input.trim(), "input");
  const command = Object.hasOwn(COMMANDS, name.toLowerCase()) ? COMMANDS[name.toLowerCase()] : null;
  if (!command) return say(`No such command: ${name}. Type help for the list.`, "warn");
  await command.run(args);
}
