import { test as base } from "@playwright/test";
import { createServer } from "vite";
import { openLab, type Lab } from "../../lab/lab";

/** Each worker's own line, and a server whose pages use it: they can import the app's modules from /src/. */
export const test = base.extend<{ clean: void }, { lab: Lab; site: string }>({
  lab: [
    // eslint-disable-next-line no-empty-pattern -- Playwright reads what a fixture needs from this pattern
    async ({}, use, info) => {
      const lab = await openLab(`${info.project.name}-${info.parallelIndex}`);
      await use(lab);
      await lab.down();
    },
    { scope: "worker" },
  ],
  site: [
    async ({ lab }, use, info) => {
      const server = await createServer({
        mode: "lab",
        logLevel: "error",
        cacheDir: `node_modules/.vite-lab-${info.parallelIndex}`,
        server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
        define: {
          "import.meta.env.VITE_BEAT": JSON.stringify(lab.beat),
          "import.meta.env.VITE_FILES": JSON.stringify(lab.files),
        },
      });
      await server.listen();
      await use(server.resolvedUrls!.local[0]);
      await server.close();
    },
    { scope: "worker" },
  ],
  clean: [
    async ({ lab }, use) => {
      await lab.fault({ kind: "clean" });
      await use();
    },
    { auto: true },
  ],
});

export { expect } from "@playwright/test";
