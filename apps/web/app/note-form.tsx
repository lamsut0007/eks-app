"use client";

import type { Upload } from "@eks-app/shared";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

export function NoteForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    setBusy(true);
    setError(null);

    try {
      let attachmentKey: string | undefined;

      if (file instanceof File && file.size > 0) {
        const res = await fetch("/api/uploads", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ filename: file.name, contentType: file.type || "application/octet-stream" }),
        });
        if (!res.ok) throw new Error("Could not get an upload URL");
        const upload = (await res.json()) as Upload;

        // Direct to S3 with the presigned URL
        const put = await fetch(upload.url, {
          method: "PUT",
          headers: { "content-type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!put.ok) throw new Error("Upload to S3 failed");
        attachmentKey = upload.key;
      }

      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: data.get("title"), body: data.get("body"), attachmentKey }),
      });
      if (!res.ok) throw new Error("Could not save the note");

      form.reset();
      router.refresh();
      // Worker updates the status a moment later
      setTimeout(() => router.refresh(), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <input name="title" placeholder="Title" required maxLength={120} />
      <textarea name="body" placeholder="Body" rows={3} maxLength={5000} />
      <input name="file" type="file" />
      <button type="submit" disabled={busy}>
        {busy ? "Saving..." : "Save"}
      </button>
      {error && <p className="error">{error}</p>}
    </form>
  );
}
