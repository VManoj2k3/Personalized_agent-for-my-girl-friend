import { NextResponse } from "next/server";
import { getKV, setKV } from "@/lib/db";
import { packingList } from "@/lib/aiTasks";

export const maxDuration = 120;

export async function GET() {
  return NextResponse.json(getKV("last_packing_list", null));
}

export async function POST(req: Request) {
  const { destination, from, to, purpose } = await req.json();
  if (!destination || !/^\d{4}-\d{2}-\d{2}$/.test(from || "") || !/^\d{4}-\d{2}-\d{2}$/.test(to || "") || to < from)
    return NextResponse.json({ error: "destination and valid dates required" }, { status: 400 });
  try {
    const r = { trip: { destination, from, to, purpose }, ...(await packingList({ destination, from, to, purpose: purpose || "" })) };
    setKV("last_packing_list", r);
    return NextResponse.json(r);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't make the list right now." }, { status: 500 });
  }
}
