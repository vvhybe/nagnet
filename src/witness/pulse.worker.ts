import { epoch } from "./evidence";
import { TICK_MS } from "./tick";

setInterval(() => self.postMessage(epoch()), TICK_MS);
