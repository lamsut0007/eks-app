import type { CreateNote, Note } from "@eks-app/shared";

export interface ProcessResult {
  wordCount: number;
  attachmentSize: number | null;
  processedBy: string;
}

export interface NotesStore {
  kind: "postgres" | "memory";
  init(): Promise<void>;
  ping(): Promise<void>;
  list(limit: number): Promise<Note[]>;
  get(id: string): Promise<Note | null>;
  create(input: CreateNote): Promise<Note>;
  markProcessed(id: string, result: ProcessResult): Promise<void>;
  markFailed(id: string): Promise<void>;
  close(): Promise<void>;
}
