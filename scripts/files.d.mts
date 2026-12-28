import type { IncomingMessage, ServerResponse } from "node:http";

export function filesOf(folder: string): (req: IncomingMessage, res: ServerResponse) => void;
