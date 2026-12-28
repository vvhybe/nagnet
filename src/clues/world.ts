import type { Region } from "../detective/case";
import { REGIONS } from "../world/places";
import { ask } from "./ask";

const TRIES = 3;

/** The way there and back to each region. The first question also opens the connection, so it isn't counted. */
export const callWorld = (): Promise<Region[]> =>
  Promise.all(
    REGIONS.map(async ({ id }) => {
      const url = `https://dynamodb.${id}.amazonaws.com/ping`;
      const timed: number[] = [];
      for (let i = 0; i <= TRIES; i++) {
        const { ok, ms } = await ask(url, { sealed: true, ms: 4000 });
        if (!ok) break;
        if (i) timed.push(ms);
      }
      return { id, ms: timed.length ? Math.min(...timed) : null };
    }),
  );
