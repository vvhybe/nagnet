import { epoch } from "./evidence";
import { TICK_MS } from "./stalls";

setInterval(() => self.postMessage(epoch()), TICK_MS);
