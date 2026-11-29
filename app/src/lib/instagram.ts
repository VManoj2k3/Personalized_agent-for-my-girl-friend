// Instagram Graph API ("Instagram API with Instagram Login").
// Requirements: her account must be a Professional (Creator) account, and you need a Meta developer app
// with instagram_business_basic + instagram_business_content_publish permissions. See README.
const BASE = `https://graph.instagram.com/${process.env.IG_API_VERSION || "v23.0"}`;

export const igConfigured = () => !!(process.env.IG_USER_ID && process.env.IG_ACCESS_TOKEN);

async function ig<T>(path: string, init?: RequestInit & { params?: Record<string, string> }): Promise<T> {
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(init?.params ?? {})) url.searchParams.set(k, v);
  url.searchParams.set("access_token", process.env.IG_ACCESS_TOKEN!);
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
