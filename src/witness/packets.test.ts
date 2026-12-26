import { expect, it } from "vitest";
import { udpOnly } from "./packets";

it("keeps only the relay's UDP addresses: over TCP, losses are repaired out of sight", () => {
  const cloudflare = [
    "stun:stun.cloudflare.com:3478",
    "stun:stun.cloudflare.com:443",
    "turn:turn.cloudflare.com:3478?transport=udp",
    "turn:turn.cloudflare.com:3478?transport=tcp",
    "turns:turn.cloudflare.com:5349?transport=tcp",
    "turn:turn.cloudflare.com:443?transport=udp",
    "turn:turn.cloudflare.com:80?transport=tcp",
    "turns:turn.cloudflare.com:443?transport=tcp",
  ];
  expect(udpOnly(cloudflare)).toEqual([
    "turn:turn.cloudflare.com:3478?transport=udp",
    "turn:turn.cloudflare.com:443?transport=udp",
  ]);
});
