import Fastify from "fastify";
import type { Config } from "./config.js";
import { healthRoutes } from "./routes/health.js";
import { notesRoutes } from "./routes/notes.js";
import { uploadRoutes } from "./routes/uploads.js";
import type { NotesStore } from "./store/index.js";

export interface Deps {
  config: Config;
  store: NotesStore;
}

export function buildApp(deps: Deps) {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? "info",
      redact: ["req.headers.authorization", "req.headers.cookie"],
    },
    // Real client IP from Cloudflare via Traefik
    trustProxy: true,
  });

  // Gateway routes /api/* here unchanged, so everything lives under /api
  app.register(
    async (api) => {
      await api.register(healthRoutes, deps);
      await api.register(notesRoutes, deps);
      await api.register(uploadRoutes, deps);
    },
    { prefix: "/api" },
  );

  app.setErrorHandler((err, _req, reply) => {
    app.log.error({ err }, "request failed");
    reply.code(500).send({ error: "internal error" });
  });

  return app;
}
