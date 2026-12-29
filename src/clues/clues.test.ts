import { describe, expect, it } from "vitest";
import { readAgent } from "./device";
import { readTrace } from "./identity";
import { backwards, hostIn, tidy } from "./names";
import { isHome } from "./router";
import { isTrace } from "./scene";

it("only home addresses may be knocked on", () => {
  for (const ip of ["192.168.1.1", "10.0.0.138", "172.16.0.1", "172.31.255.254"]) expect(isHome(ip)).toBe(true);
  for (const ip of [
    "8.8.8.8",
    "172.32.0.1",
    "127.0.0.1",
    "192.168.1",
    "192.168.1.256",
    "192.168.01.1",
    "10.0.0.1/x",
    "",
  ])
    expect(isHome(ip)).toBe(false);
});

it("spells an address the way names do", () => {
  expect(backwards("203.0.113.7")).toBe("7.113.0.203");
  expect(backwards("2001:db8::7")).toBe("7.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.0.8.b.d.0.1.0.0.2");
  expect(backwards("2001:db8:1:2:3:4:5:6").split(".")).toHaveLength(32);
  expect(backwards("::1").split(".")).toHaveLength(32);
});

it("makes a provider's name readable", () => {
  expect(tidy("GOOGLE - Google LLC, US")).toBe("Google LLC");
  expect(tidy("Example Telecom / EXT - Example Telecom / EXT, MA")).toBe("Example Telecom");
  expect(tidy("EXAMPLE-AS, FR")).toBe("EXAMPLE-AS");
  expect(tidy("")).toBeNull();
  expect(tidy(undefined)).toBeNull();
});

describe("Cloudflare's answer", () => {
  const text = "fl=1\nip=203.0.113.7\nuag=a=b\ncolo=MAD\nloc=MA\n";
  it("is read line by line", () => {
    expect(readTrace(text)).toMatchObject({ ip: "203.0.113.7", uag: "a=b", colo: "MAD" });
  });
  it("isn't mistaken for a login page", () => {
    expect(isTrace(text)).toBe(true);
    expect(isTrace("<html><title>Hotel wifi</title><!-- ip= --></html>")).toBe(false);
  });
});

it.each([
  [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0",
    "Edge 159",
    "Windows",
  ],
  [
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    "Chrome 159",
    "Linux",
  ],
  [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
    "Safari 26",
    "macOS",
  ],
  [
    "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36",
    "Chrome 159",
    "Android",
  ],
  ["Mozilla/5.0 (X11; Linux x86_64; rv:150.0) Gecko/20100101 Firefox/150.0", "Firefox 150", "Linux"],
  ["something else", "Unknown browser", "Unknown system"],
])("%s", (agent, browser, os) => {
  expect(readAgent(agent)).toEqual({ browser, os });
});

describe("the site in what somebody typed", () => {
  it.each([
    ["example.com", "example.com"],
    ["  Example.COM ", "example.com"],
    ["https://www.example.com/a?b#c", "www.example.com"],
    ["http://example.com:8080", "example.com"],
    ["münchen.example", "xn--mnchen-3ya.example"],
    ["example.xn--p1ai", "example.xn--p1ai"],
  ])("%s", (typed, host) => expect(hostIn(typed)).toBe(host));
  it.each(["", "youtube", "two words", "localhost", "192.168.1.1", "[::1]", "javascript:alert(1)", "https://"])(
    "%j is none",
    (typed) => expect(hostIn(typed)).toBeNull(),
  );
});
