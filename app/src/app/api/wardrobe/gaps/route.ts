import { NextResponse } from "next/server";
import { wardrobeGaps } from "@/lib/aiTasks";
import { getKV, setKV } from "@/lib/db";

export const maxDuration = 120;

export async function GET() {
  return NextResponse.json(getKV("wardrobe_gaps", null));
}

export async function POST() {
  try {
    const g = await wardrobeGaps();
    setKV("wardrobe_gaps", g);
    return NextResponse.json(g);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not analyse right now." }, { status: 500 });
  }
}
