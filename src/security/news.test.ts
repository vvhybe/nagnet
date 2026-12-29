import { describe, expect, it } from "vitest";
import { isListed } from "./lists";
import { readRadar } from "./radar";

describe("blocklists", () => {
  const told = (status: number, ...data: string[]) => ({
    ...{ status, ms: 20 },
    answers: data.map((d) => ({ name: "7.113.0.203.bl.example", type: 1, TTL: 60, data: d })),
  });
  it("a name that exists means listed, one that doesn't means not", () => {
    expect(isListed(told(0, "127.0.0.2"))).toBe(true);
    expect(isListed(told(3))).toBe(false);
    expect(isListed(told(0))).toBe(false);
  });
  it("a list that won't tell isn't one that clears you", () => {
    expect(isListed(null)).toBeNull();
    expect(isListed(told(2))).toBeNull();
    // 127.255.255.254: "you ask through a public name server", and anything else is no word of theirs
    expect(isListed(told(0, "127.255.255.254"))).toBeNull();
    expect(isListed(told(0, "203.0.113.1"))).toBeNull();
  });
});

describe("Radar's news", () => {
  const item = (title: string, about: string[], o: { link?: string; date?: string } = {}) =>
    `<item><title><![CDATA[${title}]]></title><link>${o.link ?? "https://blog.cloudflare.com/x/"}</link>` +
    `<pubDate>${o.date ?? "Tue, 22 Dec 2026 14:00:00 GMT"}</pubDate>` +
    `${about.map((a) => `<category><![CDATA[${a}]]></category>`).join("")}</item>`;
  const feed = (...items: string[]) => `<rss><channel><title>Blog</title>${items.join("")}</channel></rss>`;

  it("keeps what happened to the internet, and says of what kind it was", () => {
    const read = readRadar(
      feed(
        item("A country went dark", ["Radar", "Internet Shutdown"]),
        item("A record attack", ["Radar", "DDoS"]),
        item("A leaked route", ["BGP"]),
        item("A hole in everything", ["Vulnerabilities", "DDoS"]),
        item("The year in review", ["Radar", "Year in Review"]),
        item("Buy our new shield", ["Product News", "DDoS"]),
        item("Somebody else's page", ["DDoS"], { link: "https://example.com/" }),
      ),
    );
    expect(read.map((n) => [n.title, n.kind])).toEqual([
      ["A country went dark", "outage"],
      ["A record attack", "attack"],
      ["A leaked route", "routes"],
      ["A hole in everything", "hole"],
    ]);
    expect(read[0].at).toBe(Date.UTC(2026, 11, 22, 14));
  });
  it("shows a few, and calls an empty feed broken instead of quiet", () => {
    expect(readRadar(feed(...Array(9).fill(item("Out", ["Outage"]))))).toHaveLength(6);
    expect(() => readRadar("<html>blocked</html>")).toThrow();
  });
});
