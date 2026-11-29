import * as webpush from "web-push";
import { db } from "./db";

export const pushConfigured = () => !!(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

export async function notifyAll(title: string, body: string, url = "/") {
  if (!pushConfigured()) return 0;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const subs = db.prepare("SELECT endpoint,json FROM push_subs").all() as { endpoint: string; json: string }[];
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
