import { relayOnce } from "../../src/status/relay";

type Asked = { request: Request; params: { of: string } };

/** On Cloudflare Pages this answers /status/apple and the like. scripts/serve.mjs does the same on this computer. */
export const onRequestGet = ({ request, params }: Asked) =>
  relayOnce(
    params.of,
    new URL(`/status/${params.of}`, request.url).href,
    (caches as unknown as { default: Cache }).default,
  );
