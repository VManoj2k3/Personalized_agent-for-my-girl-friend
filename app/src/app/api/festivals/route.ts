import { NextResponse } from "next/server";
import { db, today } from "@/lib/db";
import { festivalPlan } from "@/lib/aiTasks";

export const maxDuration = 180;

// Upcoming Indian/Telugu and Bavarian festivals with outfit, story and post ideas (cached per month).
export async function GET(req: Request) {
  try {
    if (new URL(req.url).searchParams.get("refresh")) db.prepare("DELETE FROM kv WHERE key=?").run(`festivals:${today().slice(0, 7)}`);
    const r = await festivalPlan();
    return NextResponse.json({ festivals: r.festivals.filter((f) => f.date >= today()).sort((a, b) => a.date.localeCompare(b.date)) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't load festivals right now." }, { status: 500 });
  }
}
