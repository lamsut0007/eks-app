import { randomUUID } from "node:crypto";
import type { CreateNote, Note } from "@eks-app/shared";
import type { NotesStore, ProcessResult } from "./types.js";

// Local dev and tests, data is per pod
export class MemoryStore implements NotesStore {
  kind = "memory" as const;
  private notes = new Map<string, Note>();

  async init() {}
  async ping() {}
  async close() {}

  async list(limit: number) {
    return [...this.notes.values()]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  }

  async get(id: string) {
    return this.notes.get(id) ?? null;
  }

  async create(input: CreateNote) {
    const note: Note = {
      id: randomUUID(),
      title: input.title,
      body: input.body,
      attachmentKey: input.attachmentKey ?? null,
      attachmentSize: null,
      wordCount: null,
      status: "pending",
      processedBy: null,
      createdAt: new Date().toISOString(),
      processedAt: null,
    };
    this.notes.set(note.id, note);
    return note;
  }

  async markProcessed(id: string, result: ProcessResult) {
    const note = this.notes.get(id);
    if (!note) return;
    Object.assign(note, {
      ...result,
      status: "processed",
      processedAt: new Date().toISOString(),
    });
  }

  async markFailed(id: string) {
    const note = this.notes.get(id);
    if (note) note.status = "failed";
  }
}
