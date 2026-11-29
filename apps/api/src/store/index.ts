import type { Config } from "../config.js";
import { MemoryStore } from "./memory.js";
import { PostgresStore } from "./postgres.js";
import type { NotesStore } from "./types.js";

export type { NotesStore } from "./types.js";

export function createStore(db: Config["db"]): NotesStore {
  return db.enabled || db.url ? new PostgresStore(db) : new MemoryStore();
}
