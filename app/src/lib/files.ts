import crypto from "crypto";
import fs from "fs";
import path from "path";
import { UPLOAD_DIR } from "./db";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type ImageMedia = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

/** Save an uploaded File; returns the stored file name. */
export async function saveUpload(file: File): Promise<string> {
  const ext = EXT[file.type];
  if (!ext) throw new Error(`Unsupported image type: ${file.type}`);
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return name;
}

/** Resolve a stored file name safely (no path traversal). */
export function uploadPath(name: string): string | null {
  if (!/^[\w.-]+$/.test(name)) return null;
  const p = path.join(UPLOAD_DIR, name);
  return fs.existsSync(p) ? p : null;
}

export function mediaTypeOf(name: string): ImageMedia {
  const ext = name.split(".").pop();
  return (Object.entries(EXT).find(([, e]) => e === ext)?.[0] ?? "image/jpeg") as ImageMedia;
}

export function readBase64(name: string): { data: string; media_type: ImageMedia } {
  const p = uploadPath(name);
  if (!p) throw new Error("file not found");
  return { data: fs.readFileSync(p).toString("base64"), media_type: mediaTypeOf(name) };
}
