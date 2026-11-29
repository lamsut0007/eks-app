import { existsSync, readFileSync } from "node:fs";
import { GetSecretValueCommand } from "@aws-sdk/client-secrets-manager";
import type { CreateNote, Note } from "@eks-app/shared";
import pg from "pg";
import { secrets } from "../aws.js";
import type { Config } from "../config.js";
import type { NotesStore, ProcessResult } from "./types.js";

const SECRET_TTL_MS = 5 * 60 * 1000;

interface DbSecret {
  username: string;
  password: string;
}

// RDS rotates the managed secret, so re-read it instead of caching forever
class SecretCache {
  private value: DbSecret | null = null;
  private fetchedAt = 0;

  constructor(private readonly arn: string) {}

  async get(force = false): Promise<DbSecret> {
    if (!force && this.value && Date.now() - this.fetchedAt < SECRET_TTL_MS) {
      return this.value;
    }
    const res = await secrets.send(new GetSecretValueCommand({ SecretId: this.arn }));
    this.value = JSON.parse(res.SecretString ?? "{}") as DbSecret;
    this.fetchedAt = Date.now();
    return this.value;
  }

  invalidate() {
    this.fetchedAt = 0;
  }
}

interface Row {
  id: string;
  title: string;
  body: string;
  attachment_key: string | null;
  attachment_size: string | null;
  word_count: number | null;
  status: Note["status"];
  processed_by: string | null;
  created_at: Date;
  processed_at: Date | null;
}

const toNote = (r: Row): Note => ({
  id: r.id,
  title: r.title,
  body: r.body,
  attachmentKey: r.attachment_key,
  attachmentSize: r.attachment_size === null ? null : Number(r.attachment_size),
  wordCount: r.word_count,
  status: r.status,
  processedBy: r.processed_by,
  createdAt: r.created_at.toISOString(),
  processedAt: r.processed_at?.toISOString() ?? null,
});

export class PostgresStore implements NotesStore {
  kind = "postgres" as const;
  private pool!: pg.Pool;
  private readonly secret: SecretCache | null;

  constructor(private readonly db: Config["db"]) {
    this.secret = db.url ? null : new SecretCache(db.secretArn);
  }

  private async connect() {
    if (this.db.url) {
      this.pool = new pg.Pool({ connectionString: this.db.url, max: 5 });
      return;
    }

    const secret = this.secret!;
    const { username } = await secret.get();
    // RDS PostgreSQL 15+ forces TLS, verify against the RDS CA bundle baked into the image
    if (!existsSync(this.db.caFile)) throw new Error(`RDS CA bundle not found at ${this.db.caFile}`);
    const ca = readFileSync(this.db.caFile, "utf8");

    this.pool = new pg.Pool({
      host: this.db.host,
      port: this.db.port,
      database: this.db.name,
      user: username,
      // Called per new connection, picks up a rotated password
      password: async () => (await secret.get()).password,
      ssl: { ca },
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });

    this.pool.on("error", (err) => {
      // 28P01 = bad password, most likely rotated
      if ((err as { code?: string }).code === "28P01") secret.invalidate();
    });
  }

  private async query<T extends pg.QueryResultRow>(text: string, values?: unknown[]) {
    try {
      return await this.pool.query<T>(text, values);
    } catch (err) {
      if ((err as { code?: string }).code === "28P01") this.secret?.invalidate();
      throw err;
    }
  }

  async init() {
    await this.connect();
    await this.query(`
      CREATE TABLE IF NOT EXISTS notes (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        title text NOT NULL,
        body text NOT NULL DEFAULT '',
        attachment_key text,
        attachment_size bigint,
        word_count integer,
        status text NOT NULL DEFAULT 'pending',
        processed_by text,
        created_at timestamptz NOT NULL DEFAULT now(),
        processed_at timestamptz
      );
      CREATE INDEX IF NOT EXISTS notes_created_at_idx ON notes (created_at DESC);
    `);
  }

  async ping() {
    await this.query("SELECT 1");
  }

  async list(limit: number) {
    const { rows } = await this.query<Row>(
      "SELECT * FROM notes ORDER BY created_at DESC LIMIT $1",
      [limit],
    );
    return rows.map(toNote);
  }

  async get(id: string) {
    const { rows } = await this.query<Row>("SELECT * FROM notes WHERE id = $1", [id]);
    return rows[0] ? toNote(rows[0]) : null;
  }

  async create(input: CreateNote) {
    const { rows } = await this.query<Row>(
      "INSERT INTO notes (title, body, attachment_key) VALUES ($1, $2, $3) RETURNING *",
      [input.title, input.body, input.attachmentKey ?? null],
    );
    return toNote(rows[0]!);
  }

  async markProcessed(id: string, r: ProcessResult) {
    await this.query(
      `UPDATE notes SET status = 'processed', word_count = $2, attachment_size = $3,
       processed_by = $4, processed_at = now() WHERE id = $1`,
      [id, r.wordCount, r.attachmentSize, r.processedBy],
    );
  }

  async markFailed(id: string) {
    await this.query("UPDATE notes SET status = 'failed' WHERE id = $1", [id]);
  }

  async close() {
    await this.pool.end();
  }
}
