import { relay } from "../../src/status/relay";

/** On Cloudflare Pages this answers /status/apple and the like. scripts/serve.mjs does the same on this computer. */
export const onRequestGet = ({ params }: { params: { of: string } }) => relay(params.of);
