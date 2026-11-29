// Instagram Graph API ("Instagram API with Instagram Login").
// Requirements: her account must be a Professional (Creator) account, and you need a Meta developer app
// with instagram_business_basic + instagram_business_content_publish permissions. See README.
import { getKV, setKV } from "./db";

// Two Meta setups:
//  - "Instagram login" (older apps): host graph.instagram.com, 60-day user token (auto-refreshed below)
//  - "Unified login" (newer apps): host graph.facebook.com, Business Integration / system-user token
// Set IG_API_HOST=graph.facebook.com for the second. Endpoints used here exist on both.
const HOST = process.env.IG_API_HOST === "graph.facebook.com" ? "graph.facebook.com" : "graph.instagram.com";
const BASE = `https://${HOST}/${process.env.IG_API_VERSION || "v23.0"}`;

// Long-lived tokens last 60 days. The morning job refreshes it (refreshIgToken) and keeps the newest
// one in the database, so the token in .env.local only has to be set once.
type Stored = { token: string; refreshed_at: number };
const token = () => getKV<Stored | null>("ig_token", null)?.token || process.env.IG_ACCESS_TOKEN || "";

export const igConfigured = () => !!(process.env.IG_USER_ID && token());

/** Refresh the long-lived token if it is older than ~7 days (Instagram allows refresh after 24h). */
export async function refreshIgToken(): Promise<string> {
  if (!igConfigured()) return "not configured";
  if (HOST !== "graph.instagram.com") return "unified login token - no refresh needed";
  const stored = getKV<Stored | null>("ig_token", null);
  if (stored && Date.now() - stored.refreshed_at < 7 * 24 * 3600 * 1000) return "fresh";
  const url = new URL("https://graph.instagram.com/refresh_access_token");
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", token());
  const r = await fetch(url, { cache: "no-store" });
  const j = await r.json();
  if (!r.ok || !j.access_token) return `refresh failed: ${j?.error?.message ?? r.status}`;
  setKV("ig_token", { token: j.access_token, refreshed_at: Date.now() });
  return "refreshed";
}

async function ig<T>(path: string, init?: RequestInit & { params?: Record<string, string> }): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(init?.params ?? {})) url.searchParams.set(k, v);
  url.searchParams.set("access_token", token());
  const res = await fetch(url, { ...init, cache: "no-store" });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Instagram error ${res.status}`);
  return json as T;
}

export type IgProfile = { username: string; followers_count: number; follows_count: number; media_count: number; profile_picture_url?: string };

export function profile() {
  return ig<IgProfile>(`/${process.env.IG_USER_ID}`, {
    params: { fields: "username,followers_count,follows_count,media_count,profile_picture_url" },
  });
}

/** Stories currently live (last 24h). */
export async function liveStories() {
  const r = await ig<{ data: { id: string; timestamp?: string }[] }>(`/${process.env.IG_USER_ID}/stories`, { params: { fields: "id,timestamp" } });
  return r.data;
}

export async function recentMedia(limit = 12) {
  const r = await ig<{ data: { id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string; like_count?: number; comments_count?: number }[] }>(
    `/${process.env.IG_USER_ID}/media`,
    { params: { fields: "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count", limit: String(limit) } },
  );
  return r.data;
}

/** Publish an image story. imageUrl must be publicly reachable JPEG. Only call after she confirms. */
export async function publishStory(imageUrl: string) {
  const c = await ig<{ id: string }>(`/${process.env.IG_USER_ID}/media`, { method: "POST", params: { image_url: imageUrl, media_type: "STORIES" } });
  // Wait for the container to finish processing.
  for (let i = 0; i < 10; i++) {
    const s = await ig<{ status_code: string }>(`/${c.id}`, { params: { fields: "status_code" } });
    if (s.status_code === "FINISHED") break;
    if (s.status_code === "ERROR") throw new Error("Instagram could not process the image");
    await new Promise((r) => setTimeout(r, 2000));
  }
  return ig<{ id: string }>(`/${process.env.IG_USER_ID}/media_publish`, { method: "POST", params: { creation_id: c.id } });
}
