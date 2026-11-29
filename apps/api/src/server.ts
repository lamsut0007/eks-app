import { buildApp } from "./app.js";
import { config } from "./config.js";
import { createStore } from "./store/index.js";

const store = createStore(config.db);
const app = buildApp({ config, store });

// DB may not be reachable yet on a fresh cluster, the startup probe gives us ~60s
for (let attempt = 1; ; attempt++) {
  try {
    await store.init();
    break;
  } catch (err) {
    if (attempt >= 10) throw err;
    app.log.warn({ err, attempt }, "store init failed, retrying");
    await new Promise((r) => setTimeout(r, 3000));
  }
}

await app.listen({ host: "0.0.0.0", port: config.port });

// preStop sleep already gave the LB time to drain, now finish in-flight requests
const shutdown = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  await store.close();
  process.exit(0);
};

process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));
