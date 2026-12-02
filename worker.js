import { httpServerHandler } from "cloudflare:node";
import { bindWorkerEnv, ensureLoaded } from "./lib/db.js";

process.env.PULSEDJ_WORKER = "1";

const { app, PORT } = await import("./server.js");
app.listen(PORT);

const handler = httpServerHandler({ port: PORT });

export default {
  async fetch(request, env, ctx) {
    bindWorkerEnv(env);
    await ensureLoaded();
    return handler.fetch(request, env, ctx);
  },
};
