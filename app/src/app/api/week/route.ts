import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";
import { weekPlan } from "@/lib/aiTasks";

export const maxDuration = 300;

export async function GET(req: Request) {
  const start = new URL(req.url).searchParams.get("start") || "";
  return NextResponse.json(getKV(`week_plan:${start}`, null));
}

export async function POST(req: Request) {
  const { start } = await req.json();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "")) return NextResponse.json({ error: "start (YYYY-MM-DD) required" }, { status: 400 });
  try {
    const plan = await weekPlan(start);
    setKV(`week_plan:${start}`, plan);
    return NextResponse.json(plan);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not make the plan right now." }, { status: 500 });
  }
}
