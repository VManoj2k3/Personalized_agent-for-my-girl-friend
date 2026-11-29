import { NextResponse } from "next/server";
import { ideas } from "@/lib/aiTasks";

export const maxDuration = 120;

export async function POST(req: Request) {
  const { mood } = await req.json().catch(() => ({}));
  try {
    return NextResponse.json(await ideas(mood));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not get ideas right now." }, { status: 500 });
  }
}
