/*
 * What can really be wrong. A verdict names the likeliest of these, and every other that would look the same from here:
 * the tests hold the tree to that (verdicts.test.ts).
 */
export const CAUSES = {
  fine: "Nothing is wrong.",
  unplugged: "The wifi is out of reach, or the cable is loose.",
  "no-address": "The router gave this device no address.",
  clock: "This device's date is wrong, and every secure site refuses it.",
  router: "The router is frozen, restarting or without power.",
  line: "The line outside or the provider is down.",
  signal: "On mobile data, the signal is too weak or the mast is overloaded.",
  allowance: "This month's mobile data is used up, or roaming is switched off.",
  gate: "A login page waits for you, as in hotels, cafés and offices.",
  guard: "A VPN or a firewall on this device lets nothing out.",
  names: "The name server is down, and only what this browser remembers still opens.",
  blocker: "An extension, an app or a filter in the router blocks them.",
  filter: "This network only lets some places through.",
  theirs: "Those places have trouble of their own.",
  loss: "A question got lost. The next look will tell.",
} as const;
export type Cause = keyof typeof CAUSES;
