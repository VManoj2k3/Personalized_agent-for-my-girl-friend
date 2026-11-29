import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";
import { shortlist } from "@/lib/aiTasks";

export const maxDuration = 300;

// Receives small previews (≈320px) of up to 300 photos; returns the best ones (0-based indexes).
export async function POST(req: Request) {
  const form = await req.formData();
  const files = form.getAll("image").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 300);
  if (files.length < 2) return NextResponse.json({ error: "Need at least 2 photos" }, { status: 400 });
  const names: string[] = [];
  for (const f of files) names.push(await saveUpload(f));
  try {
    return NextResponse.json({ picks: await shortlist(names, Number(form.get("keep") || 30)) });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Could not shortlist right now." }, { status: 500 });
  }
}
