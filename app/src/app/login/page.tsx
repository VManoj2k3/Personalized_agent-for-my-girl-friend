"use client";
import { useState } from "react";

export default function Login() {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (r.ok) location.href = "/";
    else setErr("Wrong password 🙈");
  }
  return (
    <form onSubmit={go} className="mt-24 card space-y-4 text-center">
      <div className="text-5xl">🐱</div>
      <h1 className="title">Hi Varsha</h1>
      <input className="input" type="password" placeholder="Password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus />
      {err && <p className="text-sm text-accent">{err}</p>}
      <button className="btn w-full">Open</button>
    </form>
  );
}
