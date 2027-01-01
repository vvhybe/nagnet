import { SITE } from "../site";
import { SERVICES } from "../status/sources";

/*
 * What people ask a search engine when their line lets them down. Each question gets a page of its own: the same
 * detective, with the panel that answers it moved up, and a text that is of use to someone who never presses a button.
 * The rule for a new one: the page must really be able to find the answer. There is no packet loss test here, because
 * only a copy with the relay (desk/) can measure it.
 */

/** In a text, `[words](/slug)` leads to another page. */
export const LINK = /\[([^\]]+)\]\((\/[a-z-]+)\)/;

/** The panels that can be moved up. */
export type Part = "speed" | "uses" | "play" | "watch" | "status" | "road" | "security" | "connection";
export type Section = { title: string; text?: string; list?: string[]; steps?: string[] };
export type Answer = {
  slug: string;
  /** The question, as the page's heading. */
  ask: string;
  /** For the search engine's list: up to about 50 letters, since the app's name follows. */
  title: string;
  description: string;
  short: string;
  first: Part;
  sections: Section[];
};

/** What the front page says of the app, for whoever has never heard of it. */
export const FRONT: Pick<Answer, "ask" | "short" | "sections"> = {
  ask: SITE.title,
  short:
    "Other tests give you a number. Nagnet follows your line from this device to the internet, measures it, and nags until you know who to blame.",
  sections: [
    {
      title: "What it measures",
      list: [
        "Speed: download and upload, against Cloudflare's network.",
        "Delay, also called ping or latency: at rest, and again while the line is full. The second number is the one that [ruins your calls](/bufferbloat-test).",
        "The way to your games: [your ping](/ping-so-high) to the cities where game servers stand.",
        "Long sessions: left open, it is an [internet monitor](/internet-monitor) and a [stability test](/internet-stability-test). One question a second, so that a stutter at 21:40 has a witness.",
      ],
    },
    {
      title: "What it works out",
      list: [
        "Where the line breaks: this device, [the wifi](/wifi-speed-test), the router, [the provider](/is-my-internet-down) or the name lookup.",
        `You or them: ${SERVICES.length} services are asked from where you are, and compared with what their companies admit to. Any other site is asked from around the world.`,
        "Whether you can be fooled: does your provider follow hijacked routes, and does your name server believe forged names?",
        "What your line is good for: streaming, games and video calls, each graded on what it really needs.",
        "How exposed you are: the known holes in this browser, and in your router once you say which one it is.",
      ],
    },
    {
      title: "What it can't see",
      text: "A page in a browser isn't told how strong your wifi is or who else is on it. Where something wasn't measured it says so, instead of showing you a flattering zero.",
    },
    {
      title: "No internet? Open it anyway",
      text: "After one visit the page is kept in your browser and opens without a connection. Other tests give up when you are offline. That is when this one gets interested.",
    },
    {
      title: "Why Nagnet?",
      text: "Because it nags. As long as this page is open it knocks on your line once a second, and when nobody answers you hear about it, more so the longer it takes. “Stop nagging” keeps it to the facts.",
    },
    {
      title: "What it costs",
      text: "Nothing, except data: up to 450 MB for the full test, 40 MB at most for the small one. There is no account, and your results stay in this browser.",
    },
  ],
};

export const ANSWERS: Answer[] = [
  {
    slug: "internet-so-slow",
    ask: "Why is my internet so slow?",
    title: "Why is my internet so slow? Test it and see",
    description:
      "A speed test that looks for the cause: weak wifi, a line that chokes when it is busy, a crowded provider, or a plan that was never fast. Free, nothing to install.",
    short:
      "It is nearly always one of four things: weak wifi, a line somebody else is filling, a crowded provider, or a plan that was never fast. A speed alone doesn't tell you which. Run the test and read what it found.",
    first: "speed",
    sections: [
      {
        title: "Which of the four is it?",
        list: [
          "Fast beside the router and slow in the bedroom: the wifi. Your provider has nothing to do with it, however good it feels to blame them.",
          "Fine until somebody uploads photos: the line chokes when it is full. The test times it at rest and again while full, and 60 ms more is already enough to spoil a call. That is [bufferbloat](/bufferbloat-test).",
          "Slow at the same hours every evening: your provider is crowded. Test at noon and at nine. The results stay in this browser, side by side.",
          "Slow all day, on a cable too: compare the number with what you pay for. Far below it is a complaint. Close to it is your plan.",
        ],
      },
      {
        title: "What to do, in this order",
        steps: [
          "Test beside the router, or on a cable. That one step [separates the wifi](/wifi-speed-test) from everything else.",
          "Pause downloads, cloud backups and the television, and test again.",
          "Unplug the router for 30 seconds, wait three minutes, and test a third time.",
          "Still slow? Press “copy report” and send it to your provider. It is harder to argue with than “it's slow”.",
        ],
      },
      {
        title: "How much speed is enough?",
        text: "Less than you were sold. This page calls 25 Mbps good for streaming and 50 great, and 5 Mbps each way is plenty for a video call. Games need hardly any speed at all: they need a short delay that stays short.",
      },
      {
        title: "Only one site is slow?",
        text: "Then it isn't your line: [see whether the site is down](/is-it-down). “Is it you, or is it them?” shows which services answer from where you are, and what their companies admit to.",
      },
    ],
  },
  {
    slug: "wifi-speed-test",
    ask: "WiFi speed test",
    title: "WiFi speed test: is it the wifi or the line?",
    description:
      "Test your wifi speed in two places and see what is slow: the wifi, the router or your provider. Download, upload, ping and jitter, kept side by side. Free, no app.",
    short:
      "One speed test measures the whole way and can't say which half of it is slow. Two can: one beside the router, one where you sit. The difference is your wifi.",
    first: "speed",
    sections: [
      {
        title: "How to test your wifi",
        steps: [
          "Take the phone or laptop you complain about, stand two metres from the router, and press “investigate”.",
          "Walk to where it is slow, and do it again with the same device.",
          "Compare the two under “On record”, further down. They stay in this browser.",
          "To be certain, test once on a cable. That is your line with no wifi in it at all.",
        ],
      },
      {
        title: "What the difference tells you",
        list: [
          "Nearly the same in both places: your wifi is fine. The line itself is the limit.",
          "Half of it gone, two rooms on: walls and distance. That can be cured, see below.",
          "Slow beside the router too, but fast on the cable: an old router, or a channel shared with half the building.",
          "Slow even on the cable: leave the wifi alone, and find out [why your internet is slow](/internet-so-slow).",
        ],
      },
      {
        title: "2.4, 5 or 6 GHz?",
        text: "2.4 GHz goes far and through walls, and is slow and crowded. 5 GHz is fast, and gives up after a wall or two. 6 GHz is faster still, and would like to see you. A web page isn't told which one you are on: look in the wifi settings of your device.",
      },
      {
        title: "How to make it faster",
        steps: [
          "Put the router in the open, high up, in the middle of the home. Behind the television is the worst place there is, and the most popular.",
          "Give everything that never moves a cable: the television, the console, the desk computer. The rest then has the air to itself.",
          "Too many walls? A second access point, joined by a cable. A cheap repeater listens and talks on the same radio, and loses about half on the way.",
        ],
      },
      {
        title: "Full bars, no speed?",
        text: "The bars only say how loudly you hear the router. They don't say how many neighbours are talking at the same time, or whether the router has anything to pass on. With [wifi connected and no internet](/wifi-connected-no-internet), the bars are full too.",
      },
    ],
  },
  {
    slug: "wifi-connected-no-internet",
    ask: "Why is my wifi connected, but there is no internet?",
    title: "Wifi connected but no internet? Find the break",
    description:
      "Connected only means your device can talk to the router. This page follows the line from your device to the internet, shows where it breaks, and says what to do.",
    short:
      "Because “connected” only means that your device can talk to the router. Nobody promised you the router can talk to anybody else. This page follows the line stop by stop and shows where it breaks.",
    first: "speed",
    sections: [
      {
        title: "Where it can break",
        list: [
          "Between you and the router: the wifi is on, but the router gave this device no address. Restarting the router cures most of these.",
          "In the router: it has frozen. Its lights may be on. That proves nothing.",
          "Behind the router: the line outside or the provider is down. The router's own page still opens, and nothing else does. See whether [your provider is down](/is-my-internet-down).",
          "In the name lookup (DNS): everything works, but no name is found, so every site looks dead.",
          "Nowhere at all: a login page waits for you, a blocker or a VPN says no, or the date of this device is wrong, and every secure site refuses it.",
        ],
      },
      {
        title: "How this page tells them apart",
        text: "It knocks on your router, then asks a few servers by number, and then again by name. If the numbers answer and the names don't, it is the lookup. If only the router answers, it is what lies behind it. It also matters how they fail: on a dead line questions get lost, while a login page or a firewall says no at once. Each verdict shows the questions that led to it, how sure it is, and what else it could be.",
      },
      {
        title: "What to do, in this order",
        steps: [
          "Try another device on the same wifi. If that one works, restart yours.",
          "On hotel or café wifi, open http://neverssl.com. A login page may be waiting for you.",
          "Look at the router. A red or missing internet light means that the line outside is down.",
          "Unplug the router for 30 seconds, then give it three minutes.",
          "If names are the problem, set the DNS server to 1.1.1.1 or 8.8.8.8.",
        ],
      },
      {
        title: "But how do I open this without internet?",
        text: "Visit it once while you are online. Your browser keeps the whole page, and next time it opens and investigates with no internet at all. Most speed tests just tell you that you are offline, which you knew.",
      },
    ],
  },
  {
    slug: "internet-keeps-disconnecting",
    ask: "Why does my internet keep disconnecting?",
    title: "Internet keeps disconnecting? Catch it in the act",
    description:
      "Leave this page open. It asks one tiny question a second, writes down every dropout with its time and length, and shows whether it was the wifi, the router or the provider.",
    short:
      "A speed test won't tell you: it looks for twenty seconds, and your line behaves while it is being watched. Leave this page open instead. It asks one tiny question a second and writes down each time nobody answers.",
    first: "watch",
    sections: [
      {
        title: "What the pattern says",
        list: [
          "Only on one device: that device, or how far it is from the router.",
          "On every device at once, for a few minutes: the router restarted, or the provider dropped the line.",
          "For a few seconds, again and again: weak or crowded wifi. Neighbours, walls and microwaves all count. The [wifi speed test](/wifi-speed-test) shows how much is lost on the way.",
          "At the same time every day: write that down. It is the most useful thing you can tell your provider.",
        ],
      },
      {
        title: "How to catch it",
        steps: [
          "Open this page beside the router, on a cable if you can, and leave it for an hour. The computer has to stay awake.",
          "Look at “Long sessions”: green minutes were calm, yellow and red ones weren't.",
          "Do the same where you usually sit. Calm at the router and rough there means the wifi.",
          "Rough in both places? “On record” has the times of the outages, and here is [how to use them on your provider](/internet-monitor).",
        ],
      },
      {
        title: "What usually cures it",
        list: [
          "Move the router out of the cupboard. It is a radio, not a shameful secret.",
          "Near the router use its 5 GHz network, which is less crowded. Far away use 2.4 GHz, which reaches further.",
          "Update the router's software, and try another cable between it and the wall.",
        ],
      },
    ],
  },
  {
    slug: "internet-stability-test",
    ask: "Internet stability test",
    title: "Internet stability test: is your line steady?",
    description:
      "Test how stable your internet connection is: one question a second, and every minute judged calm, shaky or rough. For gaming, calls and streaming. Free, in the browser.",
    short:
      "Fast and stable are two different things, and nobody advertises the second one. This test began when you opened the page: it asks one tiny question a second, and judges each minute by what came back late, or not at all.",
    first: "watch",
    sections: [
      {
        title: "How to read the minutes",
        list: [
          "Calm: everything was answered, and at most one answer was late.",
          "Shaky: one answer went missing, or two or three were late. A game hiccups, a call survives.",
          "Rough: two went missing, or four were late. This is where you get shot by somebody you never saw.",
          "Late means: more than twice the usual delay of that minute, and at least 40 ms on top of it.",
        ],
      },
      {
        title: "How long to test",
        list: [
          "Five minutes: enough for a line that is plainly ill. From then on the minutes count in your grade for gaming, once you have run the speed test.",
          "An hour in the evening: the honest test, because that is when your neighbours are home too.",
          "A night or a weekend: then you want the [internet monitor](/internet-monitor), and the times of every outage.",
        ],
      },
      {
        title: "What shakes a line",
        list: [
          "Wifi: distance, walls and other people's networks. Test once on a cable. If the minutes turn calm, you have your culprit.",
          "Somebody else in the house: an upload fills the line, and everything waits behind it. The [bufferbloat test](/bufferbloat-test) shows how long.",
          "Mobile data and satellite: you are handed from one mast or satellite to the next, and each time the line may stumble.",
          "Your provider: rough on a cable, on every device, with nobody else online. Now you may be angry.",
        ],
      },
      {
        title: "Is this a packet loss test?",
        text: "No. A browser has lost packets sent again without a word, so in these minutes they show up as late answers. The speed test is the one that counts them, with packets nobody sends again. Where it can't, it says “not measured”, instead of a comforting zero.",
      },
    ],
  },
  {
    slug: "internet-monitor",
    ask: "Internet connection monitor",
    title: "Internet connection monitor: log every outage",
    description:
      "Monitor your internet connection online: checked every second in a browser tab, each outage logged with its start, length and place. No app, no extension, no account.",
    short:
      "Your provider says the line was fine last night. Now you have it in writing. Leave this page open: it checks your connection every second, judges every minute, and logs each outage with its start, its length and the place where the line broke.",
    first: "watch",
    sections: [
      {
        title: "What it writes down",
        list: [
          "Every second: whether the internet answered one tiny question, and after how many milliseconds.",
          "Every minute: calm, shaky or rough. One lost answer makes a minute shaky, two make it rough, and so do four late ones.",
          "Every outage of more than a few seconds: when it began, how long it lasted, and where the line broke, from this device to your provider and beyond. Shorter gaps count as lost answers.",
          "Every speed test you run, in the same list: the fast morning next to the slow evening.",
        ],
      },
      {
        title: "How to leave it running",
        steps: [
          "Use a computer that stays awake. One that sleeps asks nothing, and a phone with its screen off is asleep.",
          "Plug it into the router if you can. On wifi you are watching the wifi too, and your provider will blame that first.",
          "Give the page a window of its own. It goes on watching behind other tabs, but some browsers shut down tabs that nobody has looked at for hours.",
          "Come back after an evening, a night or a weekend, and read “On record”.",
        ],
      },
      {
        title: "How long it remembers",
        text: "The last 200 outages and 60 speed tests stay in this browser when you close the page, and are sent to nobody. The minutes go back twelve hours, and end with the visit. An hour of watching takes about 3 MB, as much as one photo.",
      },
      {
        title: "How to use it on your provider",
        text: "“It's always dropping” gets you a script to follow. A date, a time and a length get you somebody who looks it up. Bring three outages, say that the computer was on a cable, and ask what their side saw at those minutes.",
      },
      {
        title: "What it won't do",
        text: "It watches the uptime of your line, not of your website: whether [a site is down for everyone](/is-it-down) is another question. And it sees nothing while it is closed. For a record of every day of the year, you need a small computer that never sleeps.",
      },
    ],
  },
  {
    slug: "ping-so-high",
    ask: "Why is my ping so high?",
    title: "Why is my ping so high? A ping test for gaming",
    description:
      "Test your ping to the cities where games are hosted, your jitter, NAT type and lag spikes, and find out whether it is distance, wifi, a busy line or your provider.",
    short:
      "Distance, wifi, a line that somebody is filling, or a provider that sends you the long way round. The test times the way to the cities where games are hosted, then watches your line for as long as you play.",
    first: "play",
    sections: [
      {
        title: "What is a good ping?",
        list: [
          "Up to 40 ms: great. If you still lose, it isn't the line.",
          "Up to 70 ms: good, and fine for nearly every game.",
          "Up to 110 ms: playable. In a shooter you will notice.",
          "Above 180 ms: you are watching the past.",
        ],
      },
      {
        title: "Where the milliseconds come from",
        list: [
          "Distance: light in a fibre needs about 1 ms for every 100 km, there and back. No router and no “gaming” sticker beats that. Pick a closer server.",
          "Wifi: a few milliseconds more on a good day, and sudden spikes on a bad one. The [jitter test](/jitter-test) puts a number on that.",
          "A busy line: one upload in the house can add hundreds. The test measures exactly that, as latency “while uploading”.",
          "The route: some providers send traffic for the next country through another continent. The world map shows which cities that hits.",
        ],
      },
      {
        title: "What to do, in this order",
        steps: [
          "Use a cable. It is dull advice, and it works better than all the rest together.",
          "Pause downloads, updates and cloud backups in the whole house.",
          "If [the line chokes when it is full](/bufferbloat-test), turn on smart queue management (SQM or QoS) in the router.",
          "Choose the server region with the lowest number here, not the one the game likes.",
        ],
      },
      {
        title: "Lag spikes with a good average?",
        text: "Averages lie. A match is lost in one bad second, so the page also counts late and missing answers minute by minute. Keep it open while you play, and afterwards you will know whether it was the line, or you.",
      },
    ],
  },
  {
    slug: "jitter-test",
    ask: "Jitter test",
    title: "Jitter test: how even is your internet?",
    description:
      "Measure the jitter of your internet connection: how much the delay changes from one answer to the next, what a good value is for calls and games, and how to lower it.",
    short:
      "A steady 60 ms is a line you can live with. One that jumps between 20 and 120 turns your voice into a robot's. That jumping is jitter. Press “investigate” and look for it below the three dials.",
    first: "speed",
    sections: [
      {
        title: "What is good jitter?",
        list: [
          "Up to 8 ms: great. You will never think about it again.",
          "Up to 20 ms: good, for games and for calls.",
          "Up to 40 ms: a shooter feels it, and a call begins to.",
          "Above 40 ms: poor, and above 80 bad. People ask whether you are in a tunnel.",
        ],
      },
      {
        title: "How this one is measured",
        text: "With nothing else running, the page times one tiny question after another. Jitter is the average step from each answer to the next, up or down. Other tests work it out in other ways, so compare your line with itself, at another hour or in another room, and not with a friend's screenshot.",
      },
      {
        title: "What it spoils",
        list: [
          "Calls: the app holds sound back for a moment to even it out. The more jitter, the longer it waits, and the more you talk over each other. The [video call test](/video-call-test) counts that in.",
          "Games: the others don't move, they jump.",
          "Films and music: nothing. They keep many seconds in store.",
        ],
      },
      {
        title: "How to lower it",
        steps: [
          "Test on a cable. If the jitter is gone, it was the wifi: move closer, or change to its 5 GHz network.",
          "Test while nobody else is online. If it is gone now, the line was full: see [bufferbloat](/bufferbloat-test).",
          "Still there, on a cable, at night? Then it comes from further out. Send your provider the numbers of both tests.",
        ],
      },
      {
        title: "Jitter, ping and lag",
        text: "[Ping](/ping-so-high), or latency, is how long an answer takes. Jitter is how much that changes. Lag is what you call either of them when you lose.",
      },
    ],
  },
  {
    slug: "video-call-test",
    ask: "Why do my video calls freeze?",
    title: "Video call test: why Zoom and Teams freeze",
    description:
      "Test your internet for video calls: upload, delay when the line is busy, jitter, and whether UDP gets through. It says how a voice would sound, and what spoils it.",
    short:
      "Rarely for lack of speed. A call needs little, but it needs it on time, in both directions, every fraction of a second. The test checks what calls really use and says what holds yours back.",
    first: "uses",
    sections: [
      {
        title: "What a call needs",
        list: [
          "A way up: 5 Mbps is plenty, 1.5 is tight. Most lines are far slower up than down, and your face travels up.",
          "Calm: when a backup fills the line, voices arrive late. The test measures the delay at rest and while the line is full.",
          "Evenness: with much [jitter](/jitter-test) the words come in the wrong rhythm, and the app cuts out what is late.",
          "UDP: calls prefer it, since a late word is worse than a lost one. Some office and school networks block it, and then calls limp.",
        ],
      },
      {
        title: "How a voice would sound",
        text: "The page works out a voice score with the E-model, the formula telephone companies use to plan their networks. It goes up to 4.4. Above 4 nobody complains. Below 3.6 people start to repeat themselves, and below 3.1 they start to write emails.",
      },
      {
        title: "What to do, in this order",
        steps: [
          "Pause cloud backups. They are the usual killer, because they fill the way up.",
          "Sit nearer to the router, or plug in a cable.",
          "Close what else is streaming in the house, or turn on smart queue management in the router.",
          "In a hurry? Turn off your camera. The voice gets the room, and nobody minds.",
        ],
      },
    ],
  },
  {
    slug: "bufferbloat-test",
    ask: "Bufferbloat test",
    title: "Bufferbloat test: does your line choke when busy?",
    description:
      "Measures your latency at rest, while downloading and while uploading, shows how many milliseconds a full line adds, and says how to fix bufferbloat in the router.",
    short:
      "Fast line, awful calls? When the line is full, a careless router lets everything queue, and your voice waits behind somebody's holiday photos. That is bufferbloat. This test fills the line and measures the wait.",
    first: "speed",
    sections: [
      {
        title: "How to read the result",
        list: [
          "Less than 30 ms added: the line stays calm. Nothing to repair.",
          "30 to 60 ms: you would have to look for it.",
          "60 to 200 ms: [calls stutter](/video-call-test) and games lag whenever somebody uses the line.",
          "More than 200 ms: one upload takes the whole house down with it.",
        ],
      },
      {
        title: "How it is measured",
        text: "Tiny questions go out the whole time: first with the line at rest, then while several connections fill the way down, then the way up. The dots under “Latency” are the answers. The gap between the middle at rest and the middle under load is the bloat.",
      },
      {
        title: "How to fix it",
        steps: [
          "Look for “smart queue management”, SQM, “QoS” or “bufferbloat” in your router's settings, and turn it on.",
          "Set its limits to about 85% of your measured speed, down and up. After a test, the finding here does that sum for you.",
          "Test again. You lose a little speed and get your calls back.",
          "No such setting? Then the choice is another router, or no uploads during calls.",
        ],
      },
      {
        title: "Why a faster plan doesn't help much",
        text: "A wider line fills later, but it still fills, and then the queue is as badly run as before. It is the queue that needs repair.",
      },
    ],
  },
  {
    slug: "nat-type-test",
    ask: "NAT type test",
    title: "NAT type test: open or strict, in your browser",
    description:
      "Find out in seconds whether your NAT is open or strict and whether UDP gets through, what that does to games, party chat and calls, and how to open it.",
    short:
      "Your router decides who may reach you, and with a strict one half the lobby can't. Press “investigate”: this page looks at how your router hands out ports and tells you which kind you have.",
    first: "connection",
    sections: [
      {
        title: "What the result means",
        list: [
          "Open: others can reach you once you have called out. Hosting, party chat and direct calls work. It is roughly what a console calls Open, Moderate or Type 2.",
          "Strict: the router uses a new port for everyone you talk to, so two strict players can't connect directly. Roughly Strict, or Type 3.",
          "UDP blocked: worse than strict. Most online games won't connect at all, however [good your ping](/ping-so-high) is.",
        ],
      },
      {
        title: "How it is measured",
        text: "Two servers are asked, over UDP, which port of yours they see. The same port for both means a relaxed router. A different one for each means a strict one. That is this browser on this device: a console keeps its own connection, so check its network test too.",
      },
      {
        title: "How to open a strict NAT",
        steps: [
          "Turn on UPnP in the router, then restart the console or the game.",
          "Two routers in a row, yours and the provider's? Put one of them in bridge mode.",
          "Still strict? Your provider may share one address between many customers (CGNAT). Ask for a public address of your own.",
          "Don't put the console in the “DMZ” unless you know what that opens.",
        ],
      },
    ],
  },
  {
    slug: "is-my-internet-down",
    ask: "Is my internet down?",
    title: "Is my internet down? Check line and provider",
    description:
      "Check whether your internet is down and whose fault it is: this device, the wifi, the router, or an outage at your provider, which is measured from outside. Free, no account.",
    short:
      "If you can read this, something works. The question is what. This page follows your line stop by stop, and looks at your provider from outside: how many of its networks still answer the rest of the world.",
    first: "status",
    sections: [
      {
        title: "What the verdict means",
        list: [
          "The line is clear: your internet is up. If one site won't open, ask [whether that site is down](/is-it-down) instead.",
          "The break is in this device or the wifi: nobody else has your problem. Start with [wifi that is connected without internet](/wifi-connected-no-internet).",
          "Past your router, and your provider has gone silent: an outage. Stop restarting the router. It is innocent.",
          "Past your router, but your provider looks fine from outside: it is your street, your cable, or your bill.",
        ],
      },
      {
        title: "How an outage is seen from outside",
        text: "Providers seldom publish their breakdowns while they last. So this page asks IODA, a project of Georgia Tech, how many of your provider's networks can be reached at this moment, and compares that with the two days before. The same is done for your whole country. It sees a provider go dark. It doesn't see one street.",
      },
      {
        title: "Down in your area?",
        text: "Ask a neighbour. It is still the best test there is: outage maps count complaints, and measurements from outside count whole networks. If somebody with the same provider is offline too, it isn't your router.",
      },
      {
        title: "Offline right now?",
        steps: [
          "Reading this on your phone, over mobile data? Then it is the mobile line that is being followed here, and not the one at home.",
          "If you have opened this page before on the computer at home, open it there again. It was kept, and investigates without internet.",
          "Look at the lights on the provider's box. The one for the line is red or dark? Then call them, and don't let them make you restart the computer.",
          "Once it is back, leave the [internet monitor](/internet-monitor) open. The next outage then has a date and a length.",
        ],
      },
    ],
  },
  {
    slug: "is-it-down",
    ask: "Is it down, or is it me?",
    title: "Is it down or is it me? Live outage check",
    description: `Type any site and see whether it is down for everyone or just for you. ${SERVICES.length} services are checked from your own connection, beside what their own status pages admit.`,
    short:
      "Usually it is them. Type any site, and it is asked from here and from other people's networks. The big ones are asked anyway, and put beside what the company itself admits. When the two disagree, that tells you the most.",
    first: "status",
    sections: [
      {
        title: "How to read it",
        list: [
          "No answer from here, and the company reports trouble: it is them. Make a coffee.",
          "No answer from here, but the company says all is well: something between you and them, like a blocker, a filter or your provider.",
          "Blocked: the question never left your device. An ad blocker or a filter stopped it, and says nothing about the service.",
          "It answers from here, and the company reports trouble: part of it is broken, and you may not have met that part yet.",
          "Nothing answers at all: it is you. The page then shows where your line breaks, and whether [your provider is down](/is-my-internet-down).",
        ],
      },
      {
        title: "Down for everyone, or just for you?",
        text: "A site that is silent from here proves nothing by itself. So your question is also sent to small helpers that volunteers run in other networks: one at your own provider if there is one, one in your country, and three on other continents. If they get through and you don't, it is your side, and the page says which part. The helpers belong to Globalping, which makes public which site was asked about.",
      },
      {
        title: "Why half the internet falls over at once",
        text: "Because most of it stands on a few companies. When Cloudflare or AWS has a bad morning, shops, games and banks go down together, and each of them looks guilty. That is why the internet providers and data centres come first here, and why trouble there is shouted from the top of the page.",
      },
      {
        title: "What a status page won't tell you",
        text: "Companies write their own, and they write slowly. Some services, like YouTube, Netflix, Spotify and X, publish nothing a page could read, so for those you only see whether they answer.",
      },
    ],
  },
  {
    slug: "bgp-hijack-test",
    ask: "Does my provider follow hijacked routes?",
    title: "BGP hijack test: does your provider check?",
    description:
      "Tests from your own connection whether your provider refuses hijacked BGP routes (RPKI), and whether it has signed its own addresses. Takes seconds, and nothing to install.",
    short:
      "The internet finds its way by hearsay: networks tell each other where addresses live, and anyone can lie. Careful providers check a signature first. This page finds out whether yours does, with an address that is signed wrongly on purpose.",
    first: "road",
    sections: [
      {
        title: "What a hijacked route is",
        text: "Your provider learns from its neighbours which network holds which address, by a protocol called BGP. It has no lie detector. In 2008 a provider in Pakistan told the world that YouTube lived there, and for two hours much of the world believed it. In 2018 somebody did the same with Amazon's name servers, to rob the visitors of a site for digital money.",
      },
      {
        title: "How it is measured",
        text: "Cloudflare announces two addresses for whoever wants to know. One is signed as it should be, the other carries a false signature. This page asks both. If only the first answers, somebody on your way checks. If both do, nobody does. It is the test of isbgpsafeyet.com, made on your line.",
      },
      {
        title: "What the result means",
        list: [
          "Refused: your provider, or the bigger one it buys from, throws away routes with a false signature.",
          "Followed: whoever announces a stranger's address can have your traffic come to them. What is encrypted stays encrypted, but it can still be lost, delayed or counted.",
          "Its own addresses not signed: if somebody claims your provider's addresses, nobody else can tell who is lying.",
          "Couldn't be told: the honest address didn't answer either, so the silence of the other one proves nothing.",
        ],
      },
      {
        title: "What you can do about it",
        steps: [
          "Nothing in your router helps. The check has to happen at the provider. What you can choose yourself is [who looks up your names](/dns-leak-test).",
          "Write to them: “Please drop RPKI-invalid routes, and create ROAs for your addresses.” Whoever runs the network will understand.",
          "On a network you don't trust, a VPN or Cloudflare's WARP takes your traffic to somebody who checks.",
        ],
      },
    ],
  },
  {
    slug: "dns-leak-test",
    ask: "Who can see which sites I open?",
    title: "DNS leak test: who looks up your names?",
    description:
      "See who runs the DNS server you use, whether it falls for forged answers (DNSSEC), and whether the names of the sites you open can be read on the way (ECH).",
    short:
      "Whoever looks up names for you sees the name of every site you open. Press “check”: this page asks for a name nobody has ever used, and the far end tells it who came to ask.",
    first: "road",
    sections: [
      {
        title: "Is it a leak?",
        list: [
          "Without a VPN, it is normal that your provider's name shows up here. It isn't a leak, it is the default.",
          "With a VPN, only the VPN's own name server should show up. If your provider is there too, your questions go around the tunnel: that is the leak.",
          "If you have set 1.1.1.1 or 8.8.8.8, Cloudflare or Google should show up. If not, something in between is answering for them.",
        ],
      },
      {
        title: "Three people can read along",
        text: "The name server, because you ask it. Whoever carries your line, because most sites are still greeted by name before the encryption starts. And the site itself, of course. What you read or type there stays between you and the site.",
      },
      {
        title: "What forged names are",
        text: "Names can be signed (DNSSEC), so that nobody can send you to a false address. That only helps if your name server looks at the signature. This page opens two names that are signed wrongly on purpose. If one of them opens, yours doesn't look. Routes can be forged too: that is the [BGP hijack test](/bgp-hijack-test).",
      },
      {
        title: "How to be read less",
        steps: [
          "Choose a name server you trust more than your provider: 1.1.1.1, 9.9.9.9 or another, in the router or on the device.",
          "Turn on “secure DNS” in the browser. Your questions are then encrypted, and newer browsers also hide the names of sites that offer it (ECH).",
          "On a VPN, turn on its own DNS or its leak protection, and test again.",
        ],
      },
      {
        title: "Who learns about this test",
        text: "The two places that keep the test names, dnscheck.tools and ippacket.stream, see your address, as any site does. The page asks them only when you press the button or let it investigate. Nothing of it is kept here.",
      },
    ],
  },
  {
    slug: "router-security-check",
    ask: "Is my router safe?",
    title: "Router vulnerability check: look up your model",
    description:
      "Type your router's model and see its known security holes, how bad each one is, and whether attackers are using it now. From the national vulnerability database and CISA.",
    short:
      "Look at the label on it, type the model below, and see what is known against it. The list comes from the American national vulnerability database, and says which holes are being used in real attacks.",
    first: "security",
    sections: [
      {
        title: "How to read the list",
        list: [
          "“Used in attacks” matters most. Somebody is trying that one on strangers' routers right now.",
          "The number goes up to 10. From 7 on it is serious, from 9 on it is critical.",
          "A hole on the list may already be closed in yours: it depends on the version of its software. The text usually names the versions.",
          "An empty list isn't a certificate. It can also mean that nobody looked, or that the model is spelled differently.",
        ],
      },
      {
        title: "What to do, in this order",
        steps: [
          "Update the router's software, in its own settings or its app. Turn on automatic updates if it has them.",
          "Turn off remote management, so that its settings can't be opened from the internet.",
          "Change the administrator's password if it is still the one on the label.",
          "No updates for years? Replace it. A router its maker has abandoned only gets worse.",
        ],
      },
      {
        title: "Your browser and your address too",
        text: "The same panel checks this browser for holes that attackers use. If you press the button, it also asks Shodan which doors are open at your address. That one is only asked when you say so, because asking tells it your address. Who can read [which sites you open](/dns-leak-test) is another matter.",
      },
    ],
  },
  {
    slug: "private-relay-unavailable",
    ask: "Why is iCloud Private Relay unavailable?",
    title: "Private Relay unavailable? Check your network",
    description:
      "Find out whether the network you are on blocks Apple's iCloud Private Relay or whether you are behind it right now, what that means, and what you can do about it.",
    short:
      "Because this network refuses it, because Apple has a problem, or because it isn't offered where you are. Press “investigate”: this page can tell whether the network lets it through, and whether you are behind it now.",
    first: "connection",
    sections: [
      {
        title: "What the result means",
        list: [
          "Let through: the network has nothing against it. If your iPhone still complains, look at Apple's status under “Is it you, or is it them?”, or at your iCloud+ subscription.",
          "Refused: the network answers that Apple's relay doesn't exist. Schools, offices and family filters do that on purpose, because they can't filter what they can't see.",
          "In use: this visit came out of the relay. The address and the city on this page are the relay's, not yours.",
        ],
      },
      {
        title: "Is it dangerous?",
        text: "No. Without the relay, Safari works as it did before: sites see your address, and the network can see [which sites you visit](/dns-leak-test), though not what you read on them. On a network you don't trust, use mobile data for what is private.",
      },
      {
        title: "What to do",
        steps: [
          "On the iPhone: Settings, Wi-Fi, the i beside the network's name. “Limit IP Address Tracking” should be on.",
          "At home, look for a parental control or a filter in the router, or in the DNS service you use.",
          "Try mobile data. If the relay works there, it is the wifi network that refuses it.",
        ],
      },
      {
        title: "Testing your speed?",
        text: "Then turn the relay off for a moment. While it is on, you measure the way through Apple's partners and not only your own line.",
      },
    ],
  },
];

export const answerFor = (slug: string) => ANSWERS.find((a) => a.slug === slug);
