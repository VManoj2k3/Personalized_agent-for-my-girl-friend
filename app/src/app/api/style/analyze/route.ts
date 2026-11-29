import { NextResponse } from "next/server";
import { analyzeStyle } from "@/lib/aiTasks";

export const maxDuration = 300;

export async function POST() {
  try {
    return NextResponse.json(await analyzeStyle());
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "Analysis failed" }, { status: 500 });
  }
}
