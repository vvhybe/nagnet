// Serves the built page on this computer, with the function that reads some companies' status (functions/status):
// node scripts/serve.mjs <folder> <port>
import { createServer } from "node:http";
import { relay } from "../src/status/relay.ts";
import { filesOf } from "./files.mjs";

const [folder = "dist", port = "4180"] = process.argv.slice(2);
const files = filesOf(folder);
createServer(async (req, res) => {
  const [, of] = /^\/status\/([\w-]+)$/.exec(req.url) ?? [];
  if (!of) return files(req, res);
  const told = await relay(of);
  res.writeHead(told.status, Object.fromEntries(told.headers)).end(await told.text());
}).listen(Number(port), "127.0.0.1", () => console.log(`http://localhost:${port}`));
