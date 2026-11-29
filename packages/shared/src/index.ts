import { z } from "zod";

export const NoteStatus = z.enum(["pending", "processed", "failed"]);

export const Note = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  attachmentKey: z.string().nullable(),
  attachmentSize: z.number().nullable(),
  wordCount: z.number().nullable(),
  status: NoteStatus,
  processedBy: z.string().nullable(),
  createdAt: z.string(),
  processedAt: z.string().nullable(),
});
export type Note = z.infer<typeof Note>;

export const CreateNote = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().max(5000).default(""),
  attachmentKey: z.string().startsWith("uploads/").max(300).optional(),
});
export type CreateNote = z.infer<typeof CreateNote>;

export const CreateUpload = z.object({
  filename: z.string().min(1).max(200),
  contentType: z.string().min(1).max(100),
});
export type CreateUpload = z.infer<typeof CreateUpload>;

export const Upload = z.object({
  key: z.string(),
  url: z.url(),
  expiresIn: z.number(),
});
export type Upload = z.infer<typeof Upload>;

export const Info = z.object({
  service: z.string(),
  version: z.string(),
  pod: z.string(),
  node: z.string(),
  region: z.string(),
  database: z.enum(["postgres", "memory"]),
  queue: z.boolean(),
});
export type Info = z.infer<typeof Info>;

export const JobMessage = z.object({
  type: z.literal("note.created"),
  noteId: z.uuid(),
});
export type JobMessage = z.infer<typeof JobMessage>;
