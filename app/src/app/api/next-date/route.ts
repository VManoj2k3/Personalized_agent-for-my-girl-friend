import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";

export async function GET() {
  return NextResponse.json(getKV("next_date", null));
}
export async function POST(req: Request) {
  const { when, plan } = await req.json();
  setKV("next_date", when ? { when, plan } : null);
  return NextResponse.json({ ok: true });
}
