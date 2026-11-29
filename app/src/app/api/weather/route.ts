import { NextResponse } from "next/server";
import { forecast } from "@/lib/weather";

export async function GET() {
  try {
    return NextResponse.json(await forecast());
  } catch {
    return NextResponse.json([]);
  }
}
