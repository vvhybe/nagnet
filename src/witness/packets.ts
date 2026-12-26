import type { RelayPass, Shot } from "./evidence";

/*
 * Real packets, the kind calls and games send. The page calls itself through the relay: one side sends a small
 * numbered packet 20 times a second and the other notes when it lands, so each goes up and down the visitor's
 * connection once, timed on one clock. The channel never resends and never waits for the one before: what is lost
 * stays lost, and is counted.
 */

const EVERY_MS = 50;
const SIZE = 100; // bytes; the first four are the packet's number

export type PacketWitness = {
  start(): void;
  /** Stops sending; arrivals still count. */
  stop(): void;
  /** A packet still on its way has `back: null`. */
  shots(): Shot[];
  /** Tells whether something sent from now on has come back. */
  nextAnswer(): () => boolean;
  close(): void;
};

/** The relay's addresses over UDP. Over TCP, losses are repaired out of sight and the count would be false. */
export const udpOnly = (urls: string[]) =>
  urls.filter((url) => url.startsWith("turn:") && url.includes("transport=udp"));

/** Null when the relay can't be reached over UDP within `connectMs`. Never throws. */
export async function callPackets(
  pass: RelayPass,
  clock: () => number,
  connectMs = 5000,
): Promise<PacketWitness | null> {
  const urls = udpOnly(pass.urls);
  if (!urls.length || typeof RTCPeerConnection === "undefined") return null;

  const sides: RTCPeerConnection[] = [];
  const close = () => sides.forEach((side) => side.close());
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLate = new Promise<null>((resolve) => (timer = setTimeout(resolve, connectMs, null)));
  try {
    const { username, credential } = pass;
    const config: RTCConfiguration = { iceServers: [{ urls, username, credential }], iceTransportPolicy: "relay" };
    const [up, down] = [new RTCPeerConnection(config), new RTCPeerConnection(config)];
    sides.push(up, down);

    const opened = await Promise.race([connect(up, down), tooLate]);
    if (opened && (await throughUdpRelay(up))) return witness(...opened, clock, close);
  } catch {
    // refused, blocked or malformed: the same as no relay
  } finally {
    clearTimeout(timer);
  }
  close();
  return null;
}

async function connect(up: RTCPeerConnection, down: RTCPeerConnection): Promise<[RTCDataChannel, RTCDataChannel]> {
  const out = up.createDataChannel("packets", { ordered: false, maxRetransmits: 0 });
  const open = new Promise<void>((resolve) => out.addEventListener("open", () => resolve(), { once: true }));
  const incoming = new Promise<RTCDataChannel>((resolve) =>
    down.addEventListener("datachannel", (e) => resolve(e.channel), { once: true }),
  );
  for (const [from, to] of [
    [up, down],
    [down, up],
  ]) {
    from.addEventListener("icecandidate", (e) => {
      if (e.candidate) to.addIceCandidate(e.candidate).catch(() => {}); // one bad address; the others may do
    });
  }
  // each description is handed over in the same turn it is set, so it is always there before the first candidate
  await up.setLocalDescription();
  await down.setRemoteDescription(up.localDescription!);
  await down.setLocalDescription();
  await up.setRemoteDescription(down.localDescription!);
  const [into] = await Promise.all([incoming, open]);
  return [out, into];
}

/** Whether the way in use is the relay, over UDP. A browser that doesn't say was still given no other way. */
async function throughUdpRelay(side: RTCPeerConnection) {
  type Pair = { type: string; state?: string; nominated?: boolean; localCandidateId: string };
  type Candidate = { type: string; id: string; candidateType?: string; relayProtocol?: string };
  const stats = [...(await side.getStats()).values()] as (Pair & Candidate)[];
  const pair = stats.find((s) => s.type === "candidate-pair" && s.nominated && s.state === "succeeded");
  const local = stats.find((s) => s.type === "local-candidate" && s.id === pair?.localCandidateId);
  return !local || (local.candidateType === "relay" && (local.relayProtocol ?? "udp") === "udp");
}

function witness(out: RTCDataChannel, into: RTCDataChannel, clock: () => number, close: () => void): PacketWitness {
  const shots: Shot[] = [];
  let timer: ReturnType<typeof setInterval> | undefined;
  into.binaryType = "arraybuffer";
  into.addEventListener("message", (e: MessageEvent<ArrayBuffer>) => {
    const shot = shots[new DataView(e.data).getUint32(0)];
    if (shot) shot.back = clock();
  });
  const stop = () => clearInterval(timer);
  return {
    start() {
      timer = setInterval(() => {
        const packet = new DataView(new ArrayBuffer(SIZE));
        packet.setUint32(0, shots.length);
        shots.push({ sent: clock(), back: null });
        try {
          out.send(packet.buffer);
        } catch {
          // the way is gone: a packet that can't leave doesn't come back either
        }
      }, EVERY_MS);
    },
    stop,
    shots: () => shots.map((shot) => ({ ...shot })),
    nextAnswer() {
      const from = shots.length;
      return () => shots.slice(from).some((shot) => shot.back !== null);
    },
    close() {
      stop();
      close();
    },
  };
}
