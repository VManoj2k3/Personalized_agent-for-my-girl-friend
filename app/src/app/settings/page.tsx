"use client";
import { useEffect, useState } from "react";

type Ig = { connected: boolean; error?: string; profile?: { username: string; followers_count: number; follows_count: number; media_count: number } };

function b64ToUint8(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export default function Settings() {
  const [ig, setIg] = useState<Ig>();
  const [push, setPush] = useState("");
  useEffect(() => { fetch("/api/instagram").then((r) => r.json()).then(setIg); }, []);

  async function enablePush() {
    const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!key) return setPush("Push keys not configured on the server yet.");
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setPush("On iPhone: first tap Share → Add to Home Screen, then open the app from the home screen.");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return setPush("Notifications blocked.");
    const reg = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
    await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
    setPush("Reminders on 💌");
  }

  return (
    <div className="space-y-4">
      <h1 className="title">Settings</h1>
      <div className="card space-y-2">
        <b>Story reminders</b>
        <p className="text-sm text-muted">Get a nudge in the evening if you haven&apos;t posted a story.</p>
        <button className="btn" onClick={enablePush}>Turn on notifications</button>
        {push && <p className="text-sm">{push}</p>}
      </div>
      <div className="card space-y-2 text-sm">
        <b>Instagram</b>
        {!ig && <p className="text-muted">Checking…</p>}
        {ig?.connected && ig.profile && (
          <p>@{ig.profile.username} · {ig.profile.followers_count} followers · {ig.profile.follows_count} following · {ig.profile.media_count} posts</p>
        )}
        {ig && !ig.connected && <p className="text-muted">Not connected{ig.error ? `: ${ig.error}` : ""}. Needs a Creator account + token (see README).</p>}
      </div>
      <div className="card space-y-1 text-sm">
        <b>iPhone steps → app (Shortcuts)</b>
        <ol className="list-decimal pl-5 text-muted space-y-1">
          <li>Shortcuts app → Automation → New → Time of Day 22:00, Daily, Run Immediately.</li>
          <li>Action “Find Health Samples”: Type Steps, Start Date is Today. Then “Calculate Statistics” → Sum.</li>
          <li>Action “Get Contents of URL”: <code>/api/steps</code> on this app, Method POST, Header <code>x-steps-token</code> = your STEPS_TOKEN, JSON body <code>steps</code> = the Sum.</li>
        </ol>
      </div>
      <button className="btn-ghost" onClick={async () => { await fetch("/api/login", { method: "DELETE" }); location.href = "/login"; }}>Log out</button>
    </div>
  );
}
