import { writeFileSync } from "node:fs";
import { HeadObjectCommand } from "@aws-sdk/client-s3";
import { DeleteMessageCommand, ReceiveMessageCommand, type Message } from "@aws-sdk/client-sqs";
import { JobMessage } from "@eks-app/shared";
import { s3, sqs } from "./aws.js";
import { config } from "./config.js";
import { createStore } from "./store/index.js";

// Must match maxReceiveCount on the queue (eks-infra modules/data)
const MAX_RECEIVES = 5;
const HEARTBEAT_FILE = "/tmp/heartbeat";

const log = (level: "info" | "error", msg: string, extra: Record<string, unknown> = {}) =>
  console[level === "error" ? "error" : "log"](
    JSON.stringify({ level, time: Date.now(), pod: config.pod, msg, ...extra }),
  );

// Liveness probe checks the file age
const heartbeat = () => writeFileSync(HEARTBEAT_FILE, String(Date.now()));

if (!config.jobsQueueUrl) {
  log("error", "JOBS_QUEUE_URL is not set");
  process.exit(1);
}

const store = createStore(config.db);
await store.init();
heartbeat();

let running = true;
process.on("SIGTERM", () => {
  log("info", "SIGTERM, finishing current batch");
  running = false;
});

async function handle(job: JobMessage) {
  const note = await store.get(job.noteId);
  if (!note) return;

  let attachmentSize: number | null = null;
  if (note.attachmentKey) {
    // s3:GetObject covers HeadObject
    const head = await s3.send(new HeadObjectCommand({ Bucket: config.uploadsBucket, Key: note.attachmentKey }));
    attachmentSize = head.ContentLength ?? null;
  }

  const wordCount = note.body.trim() ? note.body.trim().split(/\s+/).length : 0;
  await store.markProcessed(note.id, { wordCount, attachmentSize, processedBy: config.pod });
  log("info", "processed", { noteId: note.id, wordCount, attachmentSize });
}

async function consume(message: Message) {
  const receives = Number(message.Attributes?.ApproximateReceiveCount ?? 1);
  let job: JobMessage | null = null;

  try {
    job = JobMessage.parse(JSON.parse(message.Body ?? "{}"));
    await handle(job);
    await sqs.send(new DeleteMessageCommand({ QueueUrl: config.jobsQueueUrl, ReceiptHandle: message.ReceiptHandle }));
  } catch (err) {
    // Not deleted, SQS redelivers after the visibility timeout, the DLQ takes it after MAX_RECEIVES
    log("error", "job failed", { messageId: message.MessageId, receives, err: String(err) });
    if (job && receives >= MAX_RECEIVES) {
      await store.markFailed(job.noteId).catch(() => undefined);
    }
  }
}

while (running) {
  heartbeat();
  try {
    const res = await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl: config.jobsQueueUrl,
        MaxNumberOfMessages: 5,
        // Long polling, fewer empty receives and lower cost
        WaitTimeSeconds: 20,
        MessageSystemAttributeNames: ["ApproximateReceiveCount"],
      }),
    );
    for (const message of res.Messages ?? []) await consume(message);
  } catch (err) {
    // Network or credential hiccup, back off instead of crash looping
    log("error", "receive failed", { err: String(err) });
    await new Promise((r) => setTimeout(r, 5000));
  }
}

await store.close();
log("info", "stopped");
