// Serves the built app on this computer the way Cloudflare Pages does: node scripts/serve.mjs <folder> <port>
import { createServer } from "node:http";
import { filesOf } from "./files.mjs";

const [folder = "dist", port = "4180"] = process.argv.slice(2);
createServer(filesOf(folder)).listen(Number(port), "127.0.0.1", () => console.log(`http://localhost:${port}`));
