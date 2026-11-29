"use client";
import { useEffect, useRef, useState } from "react";
import StoryCanvas from "@/components/StoryCanvas";
import type { Layout } from "@/lib/storyRender";

type Msg = { role: "user" | "assistant"; text: string; image?: string | null; story?: { preset: string; text?: string; layout: string } };

export default function Chat() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/chat").then((r) => r.json()).then((rows) => setMsgs(rows.length ? rows : [{ role: "assistant", text: "Hey gorgeous 😌 Your boyfriend made me just to tell you you look cute today. Also: story, plan, or gossip?" }]));
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (busy || (!text.trim() && !file)) return;
    const fd = new FormData();
    fd.append("text", text);
    if (file) fd.append("image", file);
    const local: Msg = { role: "user", text, image: file ? URL.createObjectURL(file) : null };
    setMsgs((m) => [...m, local]);
    setText("");
    setFile(null);
    setBusy(true);
    try {
      const j = await (await fetch("/api/chat", { method: "POST", body: fd })).json();
      setMsgs((m) => {
        const copy = [...m];
        if (j.image) copy[copy.length - 1] = { ...local, image: j.image };
        return [...copy, { role: "assistant", text: j.text || j.error, story: j.story, image: j.generated }];
      });
    } catch {
      setMsgs((m) => [...m, { role: "assistant", text: "Network hiccup 😵 try again?" }]);
    } finally {
      setBusy(false);
    }
  }

  const imgSrc = (i: string) => (i.startsWith("blob:") ? i : `/api/files/${i}`);
  // The photo a story suggestion applies to = the latest user image before it.
  const photoFor = (idx: number) => {
    for (let i = idx; i >= 0; i--) if (msgs[i].image) return imgSrc(msgs[i].image!);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h1 className="title">Chat 💬</h1>
        <button className="text-xs text-muted" onClick={async () => { if (confirm("Clear chat?")) { await fetch("/api/chat", { method: "DELETE" }); setMsgs([]); } }}>clear</button>
      </div>
      {msgs.map((m, i) => (
        <div key={i} className={`max-w-[85%] ${m.role === "user" ? "self-end" : "self-start"}`}>
          {m.image && <a href={imgSrc(m.image)} target="_blank" rel="noreferrer"><img src={imgSrc(m.image)} alt="" className="mb-1 max-h-72 rounded-2xl" /></a>}
          {m.text && (
            <div
              className={`whitespace-pre-wrap px-3.5 py-2.5 text-sm leading-relaxed shadow-sm ${m.role === "user" ? "rounded-3xl rounded-br-md text-white" : "rounded-3xl rounded-bl-md border border-line bg-card"}`}
              style={m.role === "user" ? { background: "linear-gradient(135deg, var(--accent), var(--accent-2))" } : undefined}
            >
              {m.text}
            </div>
          )}
          {m.story && photoFor(i) && (
            <div className="mt-2 w-64">
              <StoryCanvas src={photoFor(i)!} preset={m.story.preset} layout={m.story.layout as Layout} text={m.story.text} />
            </div>
          )}
        </div>
      ))}
      {busy && <div className="self-start text-sm text-muted animate-pulse">typing…</div>}
      {/* Space so the last message isn't hidden behind the input bar. */}
      <div ref={end} className="h-20 shrink-0" />
      <form
        onSubmit={send}
        className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-xl px-4 pt-6"
        style={{ paddingBottom: "calc(4.9rem + env(safe-area-inset-bottom))", background: "linear-gradient(to bottom, transparent, var(--bg) 35%)" }}
      >
        {file && <p className="mb-1 text-xs text-muted">📎 {file.name} <button type="button" onClick={() => setFile(null)}>✕</button></p>}
        <div className="flex min-w-0 items-center gap-1.5 rounded-full border p-1.5" style={{ background: "var(--card-solid)", borderColor: "var(--line)", boxShadow: "var(--shadow)" }}>
          <label className="flex shrink-0 cursor-pointer items-center px-2 text-xl">📷<input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <input className="min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Message… (spent €12 on lunch)" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn shrink-0 px-4" disabled={busy}>Send</button>
        </div>
      </form>
    </div>
  );
}
