// Generative image editing + virtual try-on via Google Gemini image models ("Nano Banana").
// Claude (Anthropic) cannot generate images, so this needs a separate GEMINI_API_KEY.
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { UPLOAD_DIR } from "./db";
import { readBase64 } from "./files";

const MODEL = process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";
export const imageGenConfigured = () => !!process.env.GEMINI_API_KEY;

type Part = { text?: string; inlineData?: { mimeType: string; data: string }; inline_data?: { mime_type: string; data: string } };

/** Send a prompt plus reference images (stored file names); returns the stored file name of the generated image. */
export async function generateImage(prompt: string, files: string[]): Promise<string> {
  if (!imageGenConfigured()) throw new Error("Image generation not set up (GEMINI_API_KEY missing)");
  const parts: Part[] = [
    ...files.map((f) => {
      const img = readBase64(f);
      return { inline_data: { mime_type: img.media_type, data: img.data } };
    }),
    { text: prompt },
  ];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { responseModalities: ["IMAGE", "TEXT"] } }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json?.error?.message || `Gemini error ${res.status}`);
  const out: Part[] = json?.candidates?.[0]?.content?.parts ?? [];
  const img = out.find((p) => p.inlineData || p.inline_data);
  const data = img?.inlineData?.data ?? img?.inline_data?.data;
  const mime = img?.inlineData?.mimeType ?? img?.inline_data?.mime_type ?? "image/png";
  if (!data) throw new Error(out.find((p) => p.text)?.text || "No image returned");
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${mime.includes("jpeg") ? "jpg" : "png"}`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(data, "base64"));
  return name;
}

export function tryOn(personFile: string, clothFiles: string[], note = "") {
  return generateImage(
    `The first image is the person. The other images are clothing items from her wardrobe. Create a realistic full-body photo of the SAME person (keep her face, skin tone, hair and body exactly as they are - do not slim or alter her body) wearing these clothing items together, natural pose, soft natural light, clean aesthetic background. ${note}`,
    [personFile, ...clothFiles],
  );
}

export function editPhoto(file: string, instruction: string) {
  return generateImage(
    `Edit this photo: ${instruction}. Keep the person's face, identity, skin tone and body shape exactly the same - no beauty-filter face changes or body slimming. Photorealistic, Instagram-quality.`,
    [file],
  );
}

export function removeBackground(file: string) {
  return generateImage(
    "Product photo: cut out ONLY the clothing item / shoes / accessory from this photo and place it centred on a plain pure white background, flat-lay or ghost-mannequin style, no person, no hanger, no shadows, true colours and texture, sharp.",
    [file],
  );
}

/** Cut ONE named piece out of a photo that shows several (e.g. "blue wide-leg jeans" from an outfit photo). */
export function extractItem(file: string, itemName: string) {
  return generateImage(
    `Product photo: from this photo, extract ONLY the ${itemName} and place it centred on a plain pure white background, flat-lay or ghost-mannequin style, no person, no other clothing, true colours and texture, sharp.`,
    [file],
  );
}
