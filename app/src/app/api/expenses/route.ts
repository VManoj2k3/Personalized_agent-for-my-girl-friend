import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";

export async function GET(req: Request) {
  const month = new URL(req.url).searchParams.get("month") || today().slice(0, 7);
  const items = db.prepare("SELECT * FROM expenses WHERE substr(date,1,7)=? ORDER BY date DESC, id DESC").all(month);
  const totals = db.prepare("SELECT category, currency, ROUND(SUM(amount),2) total FROM expenses WHERE substr(date,1,7)=? GROUP BY category, currency ORDER BY total DESC").all(month);
  return NextResponse.json({ month, items, totals });
}

export async function POST(req: Request) {
  const x = await req.json();
  const amount = Number(x.amount);
  if (!(amount > 0) || !x.category) return NextResponse.json({ error: "amount and category required" }, { status: 400 });
  db.prepare("INSERT INTO expenses (amount,currency,category,note,date) VALUES (?,?,?,?,?)").run(amount, (x.currency || "EUR").toUpperCase(), x.category, x.note || null, x.date || today());
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  db.prepare("DELETE FROM expenses WHERE id=?").run(Number(new URL(req.url).searchParams.get("id")));
  return NextResponse.json({ ok: true });
}
