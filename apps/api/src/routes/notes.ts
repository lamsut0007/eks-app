import { GetObjectCommand } from "@aws-sdk/client-s3";
import { SendMessageCommand } from "@aws-sdk/client-sqs";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { CreateNote, type JobMessage } from "@eks-app/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { s3, sqs } from "../aws.js";
import type { Deps } from "../app.js";

const IdParams = z.object({ id: z.uuid() });

export async function notesRoutes(app: FastifyInstance, { store, config }: Deps) {
  app.get("/notes", async () => store.list(50));

  app.post("/notes", async (req, reply) => {
    const input = CreateNote.safeParse(req.body);
    if (!input.success) return reply.code(400).send({ error: z.prettifyError(input.error) });

    const note = await store.create(input.data);

    if (config.jobsQueueUrl) {
      const message: JobMessage = { type: "note.created", noteId: note.id };
      await sqs.send(
        new SendMessageCommand({ QueueUrl: config.jobsQueueUrl, MessageBody: JSON.stringify(message) }),
      );
    }

    return reply.code(201).send(note);
  });

  app.get("/notes/:id/attachment", async (req, reply) => {
    const params = IdParams.safeParse(req.params);
    if (!params.success) return reply.code(400).send({ error: "invalid id" });

    const note = await store.get(params.data.id);
    if (!note?.attachmentKey) return reply.code(404).send({ error: "not found" });

    const url = await getSignedUrl(
      s3,
      new GetObjectCommand({ Bucket: config.uploadsBucket, Key: note.attachmentKey }),
      { expiresIn: 60 },
    );
    return reply.redirect(url);
  });
}
