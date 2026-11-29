import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";
import { dateIdeas } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function GET() {
  return NextResponse.json(getKV("date_ideas", null));
}

export async function POST(req: Request) {
  const { mood, budget } = await req.json().catch(() => ({}));
  try {
    const r = await dateIdeas(mood || "", budget || "");
    setKV("date_ideas", r);
    return NextResponse.json(r);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't get ideas right now." }, { status: 500 });
  }
}
