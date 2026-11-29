export const dynamic = "force-dynamic";

// Liveness for the web pod only, does not call the api
export function GET() {
  return Response.json({ ok: true });
}
