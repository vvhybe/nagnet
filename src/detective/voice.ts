/*
 * How a voice sounds over this line, on the scale the telephone industry uses: 1 is noise, 4.4 as good as a call gets.
 * This is the E-model (ITU-T G.107) in the short form of Cole and Rosenbluth, "Voice over IP performance monitoring"
 * (2001): what delay and lost packets each take away from a perfect call.
 */

const PACKET_MS = 27; // a voice is sent in pieces of 20 ms, and a little is needed to pack it

export function voice(o: { ms: number; jitter: number; loss: number }): number {
  // one way, plus the store of packets that hides the jitter
  const d = o.ms / 2 + 2 * o.jitter + PACKET_MS;
  const late = 0.024 * d + (d > 177.3 ? 0.11 * (d - 177.3) : 0);
  const lost = 30 * Math.log(1 + 15 * o.loss);
  const r = 93.2 - late - lost;
  if (r <= 0) return 1;
  return Math.min(4.5, 1 + 0.035 * r + 7e-6 * r * (r - 60) * (100 - r));
}
