import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";
import { rateOutfit } from "@/lib/aiTasks";

export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "photo required" }, { status: 400 });
  try {
    return NextResponse.json(await rateOutfit(await saveUpload(file), String(form.get("occasion") || "") || undefined));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Couldn't rate it right now." }, { status: 500 });
  }
}
