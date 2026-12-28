import type { AppInfo } from "./frame/Frame";
import { SITE } from "./site";

/** What the shared frame says about this app. */
export const APP: AppInfo = {
  name: SITE.short,
  line: SITE.tagline,
  built: "2026-12",
  repo: SITE.repo,
  original: false,
  url: SITE.url,
  icon: "/icon.svg",
  // The footer and /privacy say this. It must stay true: tests/e2e/page.spec.ts looks for cookies and counters, and
  // whoever is asked for something new gets a line here.
  privacy: {
    kept: "Your results stay in this browser, and go when you clear its data.",
    asks: [
      { who: "Cloudflare and Google", when: "On opening", why: "whether the line is up, and what your address is" },
      { who: "The usual addresses of home routers", when: "On opening", why: "whether the router answers" },
      {
        who: "Made-up names under netlify.app and github.io",
        when: "On opening",
        why: "whether the name lookup works, and how fast",
      },
      {
        who: "The services it lists, their status pages and their icons",
        when: "On opening, then every 5 minutes",
        why: "who is in trouble",
      },
      {
        who: "Georgia Tech's IODA, with the number of your provider and your country",
        when: "On opening, then every 5 minutes",
        why: "whether your provider or your whole country has gone silent",
      },
      {
        who: "Google's or Mozilla's version list, NVD, and CISA's list on GitHub",
        when: "On opening",
        why: "whether this browser is safe, and what is being attacked",
      },
      {
        who: "This site, or Cloudflare when you run it on your own computer",
        when: "Every second",
        why: "whether the line went silent",
      },
      {
        who: "speed.cloudflare.com",
        when: "When you investigate",
        why: "the speed test, up to 450 MB, or 37 MB with “save data” on",
      },
      {
        who: "STUN servers of Cloudflare and Google, and Amazon's data centres",
        when: "When you investigate",
        why: "UDP, NAT and distances",
      },
      { who: "NVD, with the model you typed", when: "When you look up a router", why: "its known holes" },
      {
        who: "Shodan's InternetDB, with your address",
        when: "Only when you press the button",
        why: "what is open to everyone",
      },
    ],
  },
};
