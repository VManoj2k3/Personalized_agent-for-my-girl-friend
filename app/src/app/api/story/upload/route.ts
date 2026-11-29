import { NextResponse } from "next/server";
import { saveUpload } from "@/lib/files";

// Saves the finished (rendered) story so it can be published to Instagram.
export async function POST(req: Request) {
  const file = (await req.formData()).get("image");
  if (!(file instanceof File)) return NextResponse.json({ error: "image required" }, { status: 400 });
  return NextResponse.json({ file: await saveUpload(file) });
}
