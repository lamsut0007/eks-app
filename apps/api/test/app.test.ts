import { afterAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { config } from "../src/config.js";
import { MemoryStore } from "../src/store/memory.js";

const app = buildApp({ config: { ...config, jobsQueueUrl: "", uploadsBucket: "" }, store: new MemoryStore() });

afterAll(() => app.close());

describe("api", () => {
  it("reports health", async () => {
    const live = await app.inject({ url: "/api/healthz" });
    const ready = await app.inject({ url: "/api/readyz" });
    expect(live.statusCode).toBe(200);
    expect(ready.statusCode).toBe(200);
  });

  it("creates and lists notes", async () => {
    const created = await app.inject({
      method: "POST",
      url: "/api/notes",
      payload: { title: "hello", body: "one two three" },
    });
    expect(created.statusCode).toBe(201);
    expect(created.json().status).toBe("pending");

    const list = await app.inject({ url: "/api/notes" });
    expect(list.json()).toHaveLength(1);
  });

  it("rejects invalid notes", async () => {
    const res = await app.inject({ method: "POST", url: "/api/notes", payload: { title: "" } });
    expect(res.statusCode).toBe(400);
  });

  it("disables uploads without a bucket", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/uploads",
      payload: { filename: "a.png", contentType: "image/png" },
    });
    expect(res.statusCode).toBe(503);
  });

  it("exposes pod info", async () => {
    const res = await app.inject({ url: "/api/info" });
    expect(res.json()).toMatchObject({ service: "api", database: "memory" });
  });
});
