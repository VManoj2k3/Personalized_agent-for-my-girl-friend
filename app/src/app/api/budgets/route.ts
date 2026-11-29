import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { budgetStatus } from "@/lib/budget";

export async function GET() {
  return NextResponse.json(budgetStatus());
}

export async function POST(req: Request) {
  const { category, monthly } = await req.json();
  const m = Number(monthly);
  if (!category) return NextResponse.json({ error: "category required" }, { status: 400 });
  if (!(m > 0)) db.prepare("DELETE FROM budgets WHERE category=?").run(category);
  else db.prepare("INSERT INTO budgets (category,monthly) VALUES (?,?) ON CONFLICT(category) DO UPDATE SET monthly=excluded.monthly").run(category, m);
  return NextResponse.json({ ok: true });
}
