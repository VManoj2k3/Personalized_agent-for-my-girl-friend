import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";
import { roomAdvice, gearAdvice } from "@/lib/aiTasks";

export const maxDuration = 300;

export async function GET() {
  return NextResponse.json({ room: getKV("room_advice", null), gear: getKV("gear_advice", null) });
}

// part = "room" (needs room photos) or "gear" (budget light + tripod with live prices)
export async function POST(req: Request) {
  const { part } = await req.json();
  try {
    if (part === "gear") {
      const gear = await gearAdvice();
      setKV("gear_advice", gear);
      return NextResponse.json({ gear });
    }
    const room = await roomAdvice();
    setKV("room_advice", room);
    return NextResponse.json({ room });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: (e as Error).message || "Failed" }, { status: 500 });
  }
}
