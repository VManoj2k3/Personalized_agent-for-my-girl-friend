"use client";
import { useEffect, useState } from "react";
import { THEMES } from "@/lib/themes";
import { isNativeApp, registerNativePush } from "@/lib/native";

type Ig = { connected: boolean; error?: string; profile?: { username: string; followers_count: number; follows_count: number; media_count: number } };

function b64ToUint8(b64: string) {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export default function Settings() {
  const [ig, setIg] = useState<Ig>();
  const [push, setPush] = useState("");
  const [nd, setNd] = useState({ when: "", plan: "" });
  const [lang, setLang] = useState("english");
  const [theme, setTheme] = useState("sage");
  useEffect(() => {
    fetch("/api/instagram").then((r) => r.json()).then(setIg);
    fetch("/api/next-date").then((r) => r.json()).then((d) => d && setNd({ when: d.when, plan: d.plan ?? "" }));
    fetch("/api/prefs").then((r) => r.json()).then((j) => { setLang(j.content_lang); setTheme(j.ui_theme); });
  }, []);

  // Apply instantly (no reload) and save.
  async function pickTheme(id: string) {
    setTheme(id);
    document.documentElement.dataset.theme = id;
    await fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ui_theme: id }) });
  }

  async function enablePush() {
    // Inside the Android app: native notifications.
    if (isNativeApp()) {
      try {
        await registerNativePush();
        return setPush("Reminders on 💌 (Android app)");
      } catch (e) {
        return setPush((e as Error).message);
      }
    }
    const { key } = await (await fetch("/api/push")).json();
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
        <b>App look</b>
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((t) => (
            <button key={t.id} data-theme={t.id} onClick={() => pickTheme(t.id)}
              className={`rounded-2xl border p-3 text-left transition ${theme === t.id ? "ring-2 ring-[var(--accent)]" : ""}`}
              style={{ background: "var(--bg)", borderColor: "var(--line)", color: "var(--ink)" }}>
              <span className="flex gap-1">
                {["var(--accent)", "var(--accent-2)", "var(--accent-soft)", "var(--card-solid)"].map((c) => <span key={c} className="h-4 w-4 rounded-full border" style={{ background: c, borderColor: "var(--line)" }} />)}
              </span>
              <span className="mt-1.5 block text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>{t.name}</span>
              <span className="block text-[10px]" style={{ color: "var(--muted)", fontFamily: "var(--font-body)" }}>{t.desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="card space-y-2">
        <b>Content language</b>
        <p className="text-sm text-muted">Captions, “real thoughts”, reel scripts.</p>
        {[["english", "English (default)"], ["mix", "Telugu + English mix"], ["tenglish", "Tenglish (Telugu in English letters)"], ["telugu", "తెలుగు (Telugu script)"]].map(([id, label]) => (
          <label key={id} className="flex items-center gap-2 text-sm">
            <input type="radio" name="lang" checked={lang === id} onChange={() => { setLang(id); fetch("/api/prefs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content_lang: id }) }); }} />
            {label}
          </label>
        ))}
      </div>
      <div className="card space-y-2">
        <b>Notifications</b>
        <p className="text-sm text-muted">Good-morning message, story reminder, deadlines, skincare, budget and special dates.</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={enablePush}>Turn on notifications</button>
          <button className="btn-ghost" onClick={async () => { const j = await (await fetch("/api/push", { method: "PUT" })).json(); setPush(j.sent ? `Test sent to ${j.sent} device(s) 💌` : "No device received it - turn notifications on first."); }}>Send a test</button>
        </div>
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
      <div className="card space-y-2 text-sm">
        <b>Next date 💕</b>
        <input className="input" type="datetime-local" value={nd.when} onChange={(e) => setNd({ ...nd, when: e.target.value })} />
        <input className="input" placeholder="Plan (optional)" value={nd.plan} onChange={(e) => setNd({ ...nd, plan: e.target.value })} />
        <button className="btn-ghost" onClick={() => fetch("/api/next-date", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(nd) })}>Save countdown</button>
      </div>
      <button className="btn-ghost" onClick={async () => { await fetch("/api/login", { method: "DELETE" }); location.href = "/login"; }}>Log out</button>
    </div>
  );
}
