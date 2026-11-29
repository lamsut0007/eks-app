import type { Info, Note } from "@eks-app/shared";

// Server side: straight to the api Service through cluster DNS, skips Cloudflare and the LB
const base = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

async function get<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${base}${path}`, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

export const getInfo = () => get<Info>("/api/info");
export const getNotes = () => get<Note[]>("/api/notes");
