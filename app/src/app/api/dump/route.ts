import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";
import { planFromDump } from "@/lib/aiTasks";

export const maxDuration = 300;

// Receives small previews (resized on her phone); full-quality originals never leave the phone.
export async function POST(req: Request) {
  const form = await req.formData();
  const files = form.getAll("image").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 30);
  if (files.length < 2) return NextResponse.json({ error: "Pick at least 2 photos" }, { status: 400 });
  const names: string[] = [];
  for (const f of files) names.push(await saveUpload(f));
  try {
    return NextResponse.json(await planFromDump(names, String(form.get("wish") || "") || undefined));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not plan posts right now." }, { status: 500 });
  }
}
