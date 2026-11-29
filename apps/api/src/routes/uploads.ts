import { randomUUID } from "node:crypto";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CreateUpload, type Upload } from "@eks-app/shared";
import type { FastifyInstance } from "fastify";
import { s3 } from "../aws.js";
import type { Deps } from "../app.js";

const EXPIRES_IN = 300;

// Browser PUTs the file straight to S3, the API never streams the bytes
export async function uploadRoutes(app: FastifyInstance, { config }: Deps) {
  app.post("/uploads", async (req, reply) => {
    if (!config.uploadsBucket) return reply.code(503).send({ error: "uploads disabled" });

    const input = CreateUpload.safeParse(req.body);
    if (!input.success) return reply.code(400).send({ error: "invalid upload" });

    const safeName = input.data.filename.replace(/[^\w.-]/g, "_").slice(-100);
    const key = `uploads/${randomUUID()}-${safeName}`;

    const url = await getSignedUrl(
      s3,
      new PutObjectCommand({ Bucket: config.uploadsBucket, Key: key, ContentType: input.data.contentType }),
      { expiresIn: EXPIRES_IN },
    );

    const body: Upload = { key, url, expiresIn: EXPIRES_IN };
    return reply.code(201).send(body);
  });
}
