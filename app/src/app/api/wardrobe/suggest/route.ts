import { NextResponse } from "next/server";
import { suggestOutfit } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function POST(req: Request) {
  const { occasion, mood, date } = await req.json();
  try {
    return NextResponse.json(await suggestOutfit(occasion || "", mood || "", date || undefined));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not suggest an outfit right now." }, { status: 500 });
  }
}
