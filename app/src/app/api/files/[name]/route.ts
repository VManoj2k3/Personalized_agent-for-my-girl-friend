import fs from "fs";
import { uploadPath, mediaTypeOf } from "@/lib/files";

export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const p = uploadPath(name);
  if (!p) return new Response("not found", { status: 404 });
  return new Response(fs.readFileSync(p), { headers: { "Content-Type": mediaTypeOf(name), "Cache-Control": "public, max-age=31536000, immutable" } });
}
