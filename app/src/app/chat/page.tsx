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
          {m.text && <div className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.role === "user" ? "bg-accent text-white" : "bg-card border border-line"}`}>{m.text}</div>}
          {m.story && photoFor(i) && (
            <div className="mt-2 w-64">
              <StoryCanvas src={photoFor(i)!} preset={m.story.preset} layout={m.story.layout as Layout} text={m.story.text} />
            </div>
          )}
        </div>
      ))}
      {busy && <div className="self-start text-sm text-muted animate-pulse">typing…</div>}
      <div ref={end} />
      <form onSubmit={send} className="fixed bottom-16 inset-x-0 z-10 mx-auto max-w-xl px-4 pb-[env(safe-area-inset-bottom)]">
        {file && <p className="mb-1 text-xs text-muted">📎 {file.name} <button type="button" onClick={() => setFile(null)}>✕</button></p>}
        <div className="flex gap-2 rounded-full border border-line bg-card p-1 shadow">
          <label className="flex items-center px-2 text-xl cursor-pointer">📷<input type="file" accept="image/*" className="hidden" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <input className="flex-1 bg-transparent text-sm outline-none" placeholder="Edit this pic… / spent €12 on lunch / gym Tue 7pm" value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn" disabled={busy}>Send</button>
        </div>
      </form>
    </div>
  );
}
