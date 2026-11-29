import * as webpush from "web-push";
import { db } from "./db";

// Two kinds of subscribers live in push_subs:
//  - web push (browser / installed web app): endpoint = push service URL, json = PushSubscription
//  - Android app (native): endpoint = "expo:<token>", json = {"expo": "ExponentPushToken[...]"}
export const pushConfigured = () => !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
export const isExpoToken = (t: unknown): t is string => typeof t === "string" && /^Expo(nent)?PushToken\[[^\]]+\]$/.test(t);

type Sub = { endpoint: string; json: string };

async function sendWeb(subs: Sub[], title: string, body: string, url: string): Promise<number> {
  if (!subs.length || !pushConfigured()) return 0;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(JSON.parse(s.json), JSON.stringify({ title, body, url }));
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) db.prepare("DELETE FROM push_subs WHERE endpoint=?").run(s.endpoint);
    }
  }
  return sent;
}

// Expo Push Service (free, no key needed): up to 100 messages per request.
async function sendExpo(subs: Sub[], title: string, body: string, url: string): Promise<number> {
  if (!subs.length) return 0;
  let sent = 0;
  for (let i = 0; i < subs.length; i += 100) {
    const batch = subs.slice(i, i + 100);
    const messages = batch.map((s) => ({ to: JSON.parse(s.json).expo, title, body, data: { url }, channelId: "default", priority: "high" }));
    try {
      const r = await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: { accept: "application/json", "accept-encoding": "gzip, deflate", "content-type": "application/json" },
        body: JSON.stringify(messages),
      });
      const j = await r.json();
      if (!r.ok) { console.error("[push] expo request failed", r.status, JSON.stringify(j).slice(0, 300)); continue; }
      (j.data as { status: string; details?: { error?: string } }[]).forEach((t, k) => {
        if (t.status === "ok") sent++;
        else if (t.details?.error === "DeviceNotRegistered") db.prepare("DELETE FROM push_subs WHERE endpoint=?").run(batch[k].endpoint);
        else console.error("[push] expo ticket error", JSON.stringify(t).slice(0, 200));
      });
    } catch (e) {
      console.error("[push] expo send failed", e);
    }
  }
  return sent;
}

/** Send to every subscribed device (installed web app and Android app). Returns how many accepted. */
export async function notifyAll(title: string, body: string, url = "/") {
  const subs = db.prepare("SELECT endpoint,json FROM push_subs").all() as Sub[];
  const expo = subs.filter((s) => s.endpoint.startsWith("expo:"));
  const web = subs.filter((s) => !s.endpoint.startsWith("expo:"));
  const [a, b] = await Promise.all([sendWeb(web, title, body, url), sendExpo(expo, title, body, url)]);
  return a + b;
}
