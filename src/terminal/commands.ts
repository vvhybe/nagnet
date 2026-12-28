import { ask } from "../clues/ask";
import { lookUp } from "../clues/names";
import { isHome } from "../clues/router";
import { report } from "../detective/report";
import { alerts, askAround, checkRouter, clearLines, current, investigate, look, say } from "../session";
import { SITE } from "../site";
import { COMPANIES } from "../status/sources";
import { lasted } from "../watch/line";

/*
 * The terminal's commands. Each does what a button does, or something a button would be too much for.
 */

type Command = { use: string; what: string; run: (args: string[]) => void | Promise<void> };

const TYPES = ["A", "AAAA", "CNAME", "MX", "NS", "TXT", "PTR", "SOA", "CAA", "HTTPS"];
/** A host name, and nothing that could turn into a path or another address. */
export const isHost = (s: string) => /^(?=.{1,253}$)([a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(s);

export const COMMANDS: Record<string, Command> = {
  help: {
    use: "help",
    what: "this list",
    run: () => Object.values(COMMANDS).forEach((c) => say(`${c.use}: ${c.what}`)),
  },
  run: { use: "run", what: "the whole investigation, speed test included", run: () => investigate() },
  where: { use: "where", what: "follow the line and find the break", run: async () => void (await look()) },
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
      report(s.case, s.where, s.findings, SITE.name)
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
