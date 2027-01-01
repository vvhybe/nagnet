import { run, type Env } from "./index";

// What Cloudflare starts. It takes every export here for something to run, and refuses to start over a plain number.
export default {
  scheduled: (event: { scheduledTime: number }, env: Env) => run(env, new Date(event.scheduledTime), fetch),
};
