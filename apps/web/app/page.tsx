import { getInfo, getNotes } from "@/lib/api";
import { NoteForm } from "./note-form";

export const dynamic = "force-dynamic";

const formatSize = (bytes: number | null) =>
  bytes === null ? "" : bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

export default async function Home() {
  const [info, notes] = await Promise.all([getInfo(), getNotes()]);

  return (
    <main>
      <header>
        <h1>eks.viutils.com</h1>
        <p className="muted">Next.js and Fastify on EKS, with RDS, S3 and SQS</p>
      </header>

      <section className="panel">
        <h2>Served by</h2>
        <dl>
          <dt>web pod</dt>
          <dd>{process.env.POD_NAME ?? "local"}</dd>
          <dt>api pod</dt>
          <dd>{info?.pod ?? "unreachable"}</dd>
          <dt>api node</dt>
          <dd>{info?.node ?? "-"}</dd>
          <dt>version</dt>
          <dd>{info?.version ?? "-"}</dd>
          <dt>storage</dt>
          <dd>
            {info?.database ?? "-"}
            {info?.queue ? " + sqs" : ""}
          </dd>
        </dl>
      </section>

      <section className="panel">
        <h2>New note</h2>
        <NoteForm />
      </section>

      <section className="panel">
        <h2>Notes</h2>
        {!notes?.length ? (
          <p className="muted">{notes ? "No notes yet." : "API unreachable."}</p>
        ) : (
          <ul className="notes">
            {notes.map((n) => (
              <li key={n.id}>
                <div className="row">
                  <strong>{n.title}</strong>
                  <span className={`badge ${n.status}`}>{n.status}</span>
                </div>
                {n.body && <p>{n.body}</p>}
                <p className="muted small">
                  {new Date(n.createdAt).toLocaleString("en-GB", { timeZone: "Asia/Ho_Chi_Minh" })}
                  {n.wordCount !== null && ` · ${n.wordCount} words`}
                  {n.attachmentKey && (
                    <>
                      {" · "}
                      <a href={`/api/notes/${n.id}/attachment`}>attachment</a> {formatSize(n.attachmentSize)}
                    </>
                  )}
                  {n.processedBy && ` · by ${n.processedBy}`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
