import type { FastifyInstance } from "fastify";
import type { Info } from "@eks-app/shared";
import type { Deps } from "../app.js";

export async function healthRoutes(app: FastifyInstance, { store, config }: Deps) {
  // Liveness: the process is up, never touch dependencies here
  app.get("/healthz", async () => ({ ok: true }));

  // Readiness: can serve traffic, pulled out of the Service when the DB is down
  app.get("/readyz", async (_req, reply) => {
    try {
      await store.ping();
      return { ok: true };
    } catch (err) {
      app.log.warn({ err }, "readiness failed");
      return reply.code(503).send({ ok: false });
    }
  });

  app.get("/info", async (): Promise<Info> => ({
    service: "api",
    version: config.version,
    pod: config.pod,
    node: config.node,
    region: config.region,
    database: store.kind,
    queue: Boolean(config.jobsQueueUrl),
  }));
}
