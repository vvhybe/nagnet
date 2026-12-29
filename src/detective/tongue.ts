import type { Case } from "./case";
import type { Break, Location } from "./locate";
import { numbers, type Quality, type Score, type Use } from "./quality";

/*
 * What the detective says out loud. The facts are written elsewhere, politely; this is the man himself, who is rude
 * because he is right. Two rules: he only mocks what was measured or found, and he goes for the line, the router, the
 * provider and bad habits, never for who somebody is.
 */

const mb = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)}`;
const r = Math.round;

const MIN = 60_000;

/** At rest: the line answers, and nobody has measured it yet. */
const IDLE = [
  "Nag, nag. Who's there? Your internet. This time.",
  "The line has a pulse. So does a coma patient. Run the test.",
  "It works. That is the lowest compliment I know.",
  "No break anywhere. How dull. Press the button and give me something to despise.",
  "You came all this way to look at a healthy line? Investigate, or stop wasting my time.",
  "Connected isn't the same as good. Ask any marriage. Now run the test.",
  "I can already smell a cheap router. Let me prove it.",
];

/** He knocks first, and says who came to the door. */
const KNOCK: Record<Exclude<Break, "none">, string> = {
  "no-link": "Nag, nag. Who's there? Nobody. You're not connected to anything.",
  "no-address": "Nag, nag. Who's there? Your router. It won't tell you your address, and it won't say why.",
  "past-router": "Nag, nag. Who's there? Just your router. Your provider couldn't make it.",
  "router-silent": "Nag, nag. Who's there? Not your router. It used to get the door.",
  "router-or-past": "Nag, nag. Who's there? Not your internet. Let me ask the router whose fault that is.",
  mobile: "Nag, nag. Who's there? Not the mast. Walk ten steps and knock again.",
  "provider-dark": "Nag, nag. Who's there? Nobody. Your whole provider has left the building.",
  "turned-away": "Nag, nag. Who's there? Somebody with a list, and you're not on it.",
  clock: "Nag, nag. Who's there? Depends. What year does your computer think it is?",
  blocked: "Nag, nag. Who's there? The bouncer you hired. He doesn't know you either.",
  few: "Nag, nag. Who's there? Only the ones this network approves of.",
  names: "Nag, nag. Who's there? No idea, and your name server doesn't know either.",
  "some-sites": "Nag, nag. Who's there? Some of them. The rest pretend they're out.",
};

const BROKEN: Record<Exclude<Break, "none">, string[]> = {
  "no-link": [
    "Brilliant. The wifi is off and you called a detective.",
    "The patient isn't sick. The patient isn't plugged in.",
    "Diagnosis: no cable, no wifi, no internet. Seven years of medical school for this.",
    "You are offline because you are not connected. I'll wait while that sinks in.",
  ],
  "no-address": [
    "Your router let you in and then refused to give you a name. Even it doesn't want to know you.",
    "Connected to a router that has forgotten its only job. Restart the idiot.",
    "You have wifi the way a mannequin has a job: dressed for it, and nothing happens.",
  ],
  "past-router": [
    "Your router is innocent, for once. Your provider is lying in the road with its legs in the air.",
    "The router is alive. Your provider isn't. Call them, and enjoy the music.",
    "It isn't you. Savour that, it won't happen often. Your provider is down.",
    "Everybody lies. Your provider does it with a monthly invoice.",
  ],
  "router-silent": [
    "Your router just died. It had one job and a blinking light, and it kept the light.",
    "Time of death: just now. Pull the plug, count to ten, and pretend you're a doctor.",
    "The router stopped talking. Finally, something we have in common. Restart it.",
  ],
  "router-or-past": [
    "It's the router or whoever is behind it. Let me ask the router and I'll tell you which of the two to insult.",
    "One of two idiots did this. Let me check the router and we'll know whom to blame.",
  ],
  mobile: [
    "You are standing where phones go to die. Walk ten steps, or stay and pretend it's a retreat.",
    "The mast can't hear you. For once it isn't what you say, it's where you stand.",
    "One bar, no internet, and you still opened a speed test. I admire hope. In idiots.",
  ],
  "provider-dark": [
    "Your whole provider went under, and it took you along. You pay for this by the month.",
    "It isn't you, it isn't your router, it's thousands of you. Misery loves company; so does your provider.",
    "Your provider dropped off the map. Somebody tripped over a cable, and somebody else will write that you were valued.",
  ],
  "turned-away": [
    "Someone slams the door in your face, and quickly. Find the login page you closed without reading.",
    "Every question comes back with a no. I know the feeling. Usually it's a login page, or a firewall with an ego.",
    "The network heard you and said no. Did you log in, or did you hope nobody would ask?",
  ],
  clock: [
    "Your computer thinks it's years ago. So does your haircut, but the haircut doesn't break the internet.",
    "Every site you visit is from the future, says your clock. Either you invented time travel or you can't set a watch.",
    "The line may be perfect. We'll never know, because your device can't read a calendar.",
  ],
  blocked: [
    "The line is fine. You installed a bouncer, and now he won't let you in either.",
    "Something on your side is saying no in your name. I'd ask who installed it, but we both know.",
    "No server is that fast at rejecting you. This one is local. Check your extensions, then your choices.",
  ],
  few: [
    "A handful of places answer and the rest are off limits. You're on a leash. Who's holding it?",
    "This network lets out only what it likes. A school, an office, or a very lonely router.",
  ],
  names: [
    "The internet is fine. Your name server has forgotten everybody. Use another one: 1.1.1.1, it's free.",
    "Every road is open and nobody can read the map. That's your DNS, and it's an embarrassment.",
    "The line works, the phone book is on fire. Change your DNS and act like you knew.",
  ],
  "some-sites": [
    "Half the internet answers. The other half is blocked, broken, or has met you before.",
    "Some places answer and some don't. Somebody between you and them is a coward. Let's find out who.",
  ],
};

/**
 * An outage that lasts gets him going. He knocks, then he says what he thinks of whoever did it, and then he nags. He
 * never says how long it has been to the second: the page does, and a joke that is wrong isn't one.
 */
const NAGS: { after: number; lines: string[] | null }[] = [
  { after: 0, lines: null },
  { after: MIN, lines: null },
  {
    after: 5 * MIN,
    lines: [
      "Nag, nag. Over five minutes. Step one is still down there. It won't do itself.",
      "Over five minutes. There's a list below. Reading it was the easy part.",
    ],
  },
  {
    after: 15 * MIN,
    lines: [
      "Nag, nag. Over a quarter of an hour. I wrote down when it began, for when somebody denies it.",
      "Over fifteen minutes. This is what people did in the evenings once. Horrible, isn't it?",
    ],
  },
  {
    after: 30 * MIN,
    lines: [
      "Nag, nag. Over half an hour. I'm still knocking. One of us has to have standards.",
      "Over half an hour. Have you tried the list, or only the sighing?",
    ],
  },
  {
    after: 60 * MIN,
    lines: [
      "Nag, nag. Over an hour. This isn't an outage anymore, it's a lifestyle.",
      "Over an hour. The patient won't get up by itself. Do something, or call somebody who will.",
    ],
  },
  {
    after: 180 * MIN,
    lines: ["Nag, nag. Over three hours. I'd say I'm disappointed, but that takes expectations."],
  },
];
/** How far he has got with an outage that has lasted this long. With each step he has something new to say. */
export const nagOf = (down: number) => NAGS.findLastIndex((n) => down >= n.after);

/** The line is back, and he hasn't forgotten. */
const BACK = [
  (gone: string) => `Look who's back. Gone for ${gone}, and not one word of apology.`,
  (gone: string) => `Nag, nag. Who's there? Your internet. It was out for ${gone} and won't say with whom.`,
  (gone: string) => `It lives. ${gone} dead, and that stays on the record. I don't forgive, I archive.`,
];
/** The page is open, and still nobody has pressed the button. */
const WAITED = [
  {
    after: 60 * MIN,
    line: "Nag, nag. Over an hour of staring, and no test. I'm a detective, not an aquarium.",
  },
  {
    after: 10 * MIN,
    line: "Nag, nag. Over ten minutes, and you still haven't run the test. Did you come for the lighting?",
  },
];
/** A line with a past. */
const HABIT = [
  (n: number) => `I've caught this line dead ${n} times in seven days. Once is bad luck. This is a habit.`,
  (n: number) => `It works, says the line that died ${n} times in seven days. I kept the dates. Show them to somebody.`,
];
const HABIT_FROM = 3;

/** What he knows besides the case itself. */
export type Memory = {
  /** How long the line has been down, in ms. Null: it isn't. */
  down?: number | null;
  /** How long it was gone, in words, when it has only just come back. */
  gone?: string | null;
  /** How long the page has been open without a test, in ms. */
  waited?: number;
  /** How often the line died in the last seven days. */
  died?: number;
};

/** After a test: the first that fits, so the worst sin comes first. */
type Facts = ReturnType<typeof numbers> & { c: Case; worst: Score };
const SINS: { when: (f: Facts) => boolean; lines: ((f: Facts) => string)[] }[] = [
  {
    when: (f) => f.froze !== null && f.froze >= 3000,
    lines: [
      (f) => `It stopped breathing for ${(f.froze! / 1000).toFixed(1)} seconds. In a hospital we call the family.`,
      (f) =>
        `Your line dropped dead for ${(f.froze! / 1000).toFixed(1)} seconds and came back as if nothing happened. Like your ex.`,
    ],
  },
  {
    when: (f) => f.down !== null && f.down < 5,
    lines: [
      (f) => `${mb(f.down!)} Mbps. Your network is shit, and I say that with all the bedside manner I have.`,
      (f) => `${mb(f.down!)} Mbps. Somebody sold you this, and somebody bought it. I can't decide who I despise more.`,
      (f) => `${mb(f.down!)} Mbps. I've seen glaciers with more ambition.`,
      (f) => `${mb(f.down!)} Mbps. It isn't a connection, it's a rumour of one.`,
    ],
  },
  {
    when: (f) => f.bloat !== null && f.bloat >= 200,
    lines: [
      (f) =>
        `One big transfer and it chokes for ${r(f.bloat!)} ms. A line with asthma, and a router that hides the inhaler.`,
      (f) => `Fast, until somebody uses it. Then ${r(f.bloat!)} ms of panic. Your router is shit at queues.`,
      (f) =>
        `Add one upload and it falls apart: ${r(f.bloat!)} ms. My patients handle stress better, and they're dying.`,
    ],
  },
  {
    when: (f) => f.missing !== null && f.missing >= 0.025,
    lines: [
      (f) => `It loses ${mb(f.missing! * 100)}% of what you send. That's not a line, that's a leak with a contract.`,
      (f) => `${mb(f.missing! * 100)}% of your packets never arrive. The post office is laughing at you.`,
    ],
  },
  {
    when: (f) => f.up !== null && f.up < 3 && (f.down ?? 0) > 5 * f.up,
    lines: [
      (f) => `${mb(f.down!)} down, ${mb(f.up!)} up. You were sold a motorway with a bicycle lane back.`,
      (f) => `${mb(f.up!)} Mbps up. You can hear the whole world and it can't hear you. The world isn't complaining.`,
      (f) => `${mb(f.up!)} Mbps up. On a video call you're not a person, you're a slideshow.`,
    ],
  },
  {
    when: (f) => f.idle !== null && f.idle >= 150,
    lines: [
      (f) => `${r(f.idle!)} ms before anything answers. I've had shorter waits for a kidney.`,
      (f) => `${r(f.idle!)} ms of silence before every word. Profound in a poet. Pathetic in a line.`,
    ],
  },
  {
    when: (f) => f.jitter !== null && f.jitter >= 30,
    lines: [
      (f) => `The delay jumps around by ${r(f.jitter!)} ms. It's not a line, it's a nervous condition.`,
      () => "It can't hold a rhythm for two seconds. My guess is wifi through three walls, and I don't guess.",
    ],
  },
  {
    when: (f) => f.c.udp?.open === false,
    lines: [
      () => "This network blocks UDP. No games, crippled calls. Somebody was paid to configure that.",
      () => "UDP is blocked. Whoever runs this network hates fun, and is bad at their job.",
    ],
  },
  {
    when: (f) => f.down !== null && f.down < 25,
    lines: [
      (f) => `${mb(f.down!)} Mbps. Not dead, not alive. A line for people who have given up.`,
      (f) => `${mb(f.down!)} Mbps. Congratulations, you live in 2009. Keep your receipts.`,
      (f) => `${mb(f.down!)} Mbps. Enough for one person with no hobbies.`,
    ],
  },
  {
    when: (f) => f.worst <= 3,
    lines: [
      () => "Mediocre. Not even interestingly bad. I wouldn't write a paper about it.",
      () => "It'll do. That's what they'll put on its tombstone.",
      () => "It works most of the time, like a politician. Read below what's wrong with it.",
    ],
  },
  {
    when: (f) => f.worst === 5,
    lines: [
      () => "Annoyingly healthy. If you still lose your games, it's you. It was always you.",
      () => "Nothing wrong with it. I checked twice, out of spite.",
      () => "Perfect line. You've just lost your last excuse.",
      (f) => `${mb(f.down ?? 0)} Mbps and not a single sin. What a waste of a detective.`,
    ],
  },
  {
    when: () => true,
    lines: [
      () => "Good. Not great, and you know it. Stop fishing for compliments.",
      () => "Decent. Somebody in your house must have chosen the router, and it wasn't you.",
      () => "I went looking for a corpse and found a mild cold. It'll live.",
      () => "It's good. I hate it when that happens.",
    ],
  },
];

const pick = <T>(all: T[], seed: number): T => all[Math.abs(Math.trunc(seed)) % all.length];

/** One line on how things stand. The same seed gives the same line, so he doesn't change his mind while you read. */
export function sneer(
  c: Case,
  where: Location | null,
  uses: Quality[] | null,
  seed: number,
  { down = null, gone = null, waited = 0, died = 0 }: Memory = {},
): string | null {
  if (!where) return null;
  const { kind } = where;
  if (kind !== "none") {
    if (down === null) return pick([KNOCK[kind], ...BROKEN[kind]], seed);
    const step = nagOf(down);
    return step <= 0 ? KNOCK[kind] : pick(NAGS[step].lines ?? BROKEN[kind], seed);
  }
  if (gone) return pick(BACK, seed)(gone);
  if (!c.speed || !uses)
    return (
      WAITED.find((w) => waited >= w.after)?.line ?? (died >= HABIT_FROM ? pick(HABIT, seed)(died) : pick(IDLE, seed))
    );
  const f: Facts = { ...numbers(c), c, worst: Math.min(...uses.map((u) => u.score)) as Score };
  return pick(SINS.find((s) => s.when(f))!.lines, seed)(f);
}

/** What each use comes down to, from 1 to 5. */
const USES: Record<Use, Record<Score, string>> = {
  Streaming: {
    1: "Read a book. It loads instantly.",
    2: "You'll watch a circle turn. It has a better plot anyway.",
    3: "HD, if nobody else in the house is breathing.",
    4: "4K for one. Don't tell the others.",
    5: "4K in every room. Rot in peace.",
  },
  Gaming: {
    1: "You're dead already. You'll see it in a second.",
    2: "You'll blame the lag. For once you'll be right.",
    3: "Play chess.",
    4: "Good enough that some of it is your fault.",
    5: "The line is flawless. So the problem sits in the chair.",
  },
  Calls: {
    1: "Send a letter.",
    2: '"Can you hear me?" No. Nobody can.',
    3: "They'll hear every second word. Choose them well.",
    4: "They'll hear you clearly. Whether they want to isn't my department.",
    5: "Crystal clear. You'll need a better excuse to hang up.",
  },
};
export const jab = (use: Use, score: Score) => USES[use][score];

/** On whom the line believes. */
export const TRUST = {
  fooled: "Your provider follows anyone who points down a dark alley and says “this way”. I've met smarter sheep.",
  careful: "Your provider asks for papers before it follows anyone. I'm as surprised as you are.",
};

/** On the security of things. */
export const SAFETY = {
  browser: "Attackers have a key to this browser and you've been too busy to update it. Do it now. I'll watch.",
  fine: "No known way in through this browser. Don't get cocky, that's what the last one said.",
  router: "That router is a door with a welcome mat. Update it, or replace it with a rock.",
  listed: "Either somebody in your house is a criminal, or your fridge is. I'd question the fridge first.",
  open: "Your address has doors open to the whole internet. Were you expecting guests?",
};
