import type { Service } from "../detective/case";
import { SERVICES } from "../status/sources";
import { ask } from "./ask";

/** Knocks on every door at once. */
export const callServices = (): Promise<Service[]> =>
  Promise.all(
    SERVICES.map(async ({ name, knock }) => {
      const { ok, ms } = await ask(knock, { sealed: true, ms: 6000 });
      return { name, ok, ms };
    }),
  );
