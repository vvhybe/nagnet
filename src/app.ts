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
    kept: "Your results and your router's address stay in this browser, and go when you clear its data.",
    asks: [
      {
        who: "Cloudflare and Google",
        when: "On opening",
        why: "whether the line is up, what your address is, and whether you can be fooled or read on the way",
      },
      { who: "The usual addresses of home routers", when: "On opening", why: "whether the router answers" },
      {
        who: "Made-up names under netlify.app and github.io, and if both fail under vercel.app and web.app",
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
        who: "RIPE, with your provider's block of addresses",
        when: "On opening",
        why: "whether your provider signed its addresses",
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
      // only a copy with a relay (desk/) asks it
      ...(process.env.NEXT_PUBLIC_FILES
        ? [
            {
              who: `Cloudflare's relay, with a password from ${new URL(process.env.NEXT_PUBLIC_FILES).hostname}`,
              when: "When you investigate",
              why: "how many packets get lost on the way",
            },
          ]
        : []),
      {
        who: "dnscheck.tools and ippacket.stream",
        when: "When you investigate, or press “check”",
        why: "who looks up names for you, and whether forged ones are refused",
      },
      {
        who: "Globalping, which makes public which site was asked about",
        when: "When you ask about a site",
        why: "whether it is down for everyone",
      },
      { who: "NVD, with the model you typed", when: "When you look up a router", why: "its known holes" },
      {
        who: "Shodan's InternetDB and four blocklists, with your address",
        when: "Only when you press the button",
        why: "what is open to everyone, and who has you on a list",
      },
    ],
  },
};
