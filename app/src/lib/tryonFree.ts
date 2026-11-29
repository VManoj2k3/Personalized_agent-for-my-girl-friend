// Free, realistic virtual try-on through public Hugging Face demos of open-source try-on models
// (FASHN VTON 1.5, Leffa, OOTDiffusion, IDM-VTON). No paid key needed. These demos are run by volunteers: they can
// be slow, queued, asleep or broken, so we try them in order and the app falls back to the photo
// collage if all fail. Licences are non-commercial (fine for this personal app).
// Optional: a free Hugging Face token (HF_TOKEN) gives a bigger free GPU quota.
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Client, handle_file } from "@gradio/client";
import { UPLOAD_DIR } from "./db";
import { uploadPath } from "./files";

export type GarmentKind = "upper" | "lower" | "dress";
type Garment = { file: string; name: string; kind: GarmentKind };

const token = process.env.HF_TOKEN?.startsWith("hf_") ? (process.env.HF_TOKEN as `hf_${string}`) : undefined;
const blob = (file: string) => new Blob([fs.readFileSync(uploadPath(file)!)]);

/** Clothing type -> what try-on models understand. Shoes, bags and accessories aren't supported by them. */
export function garmentKind(type: string): GarmentKind | null {
  if (["top", "outerwear", "gymwear"].includes(type)) return "upper";
  if (type === "bottom") return "lower";
  if (["dress", "saree", "kurta", "nightwear"].includes(type)) return "dress";
  return null;
}

async function saveResult(data: unknown): Promise<string> {
  const first = Array.isArray(data) ? data[0] : data;
  const url = (first as { url?: string })?.url;
  if (!url) throw new Error("no image returned");
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download ${r.status}`);
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.png`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(await r.arrayBuffer()));
  return name;
}

type Provider = { name: string; supports: GarmentKind[]; run: (person: string, g: Garment) => Promise<string> };

// FASHN VTON 1.5 (Apache-2.0, 2026) gave the best result on her real photo: it changes only the
// chosen garment and keeps the rest of her outfit. The official demo is often busy, so copies of
// the same model are tried too (they share her account's daily GPU quota).
const FASHN_SPACES = ["fashn-ai/fashn-vton-1.5", "merve/fashn-vton-1.5", "Nymbo/fashn-vton-1.5", "hmajid2301/fashn-vton-1.5"];
async function fashn(person: string, g: Garment): Promise<string> {
  let last: unknown;
  for (const space of FASHN_SPACES) {
    try {
      const c = await Client.connect(space, { token });
      const r = await c.predict("/try_on", {
        person_image: handle_file(blob(person)),
        garment_image: handle_file(blob(g.file)),
        category: g.kind === "upper" ? "tops" : g.kind === "lower" ? "bottoms" : "one-pieces",
        garment_photo_type: "flat-lay",
        num_timesteps: 30,
        guidance_scale: 1.5,
        seed: 42,
        // Masked mode erases the old garment area first (needed for dresses over skirts, skirt -> pants).
        // Maskless mode keeps more of her look and already worked well for tops.
        segmentation_free: g.kind === "upper",
      });
      return await saveResult(r.data);
    } catch (e) {
      last = e;
      const msg = (e as Error)?.message ?? "";
      if (/quota|runs limit/i.test(msg)) break; // quota is per account, other copies won't help
    }
  }
  throw last instanceof Error ? last : new Error("FASHN unavailable");
}

// Own FASHN service on Modal (tryon-service/): fast and no daily quota. Used first when configured.
async function modalTryOn(person: string, g: Garment): Promise<string> {
  const url = process.env.MODAL_TRYON_URL, tok = process.env.MODAL_TRYON_TOKEN;
  if (!url || !tok) throw new Error("Modal try-on not configured");
  const b64 = (f: string) => fs.readFileSync(uploadPath(f)!).toString("base64");
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: tok,
      person: b64(person),
      garment: b64(g.file),
      category: g.kind === "upper" ? "tops" : g.kind === "lower" ? "bottoms" : "one-pieces",
      garment_photo_type: "flat-lay",
      segmentation_free: g.kind === "upper",
      num_timesteps: 30,
    }),
  });
  if (!r.ok) throw new Error(`Modal ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const j = (await r.json()) as { image: string; seconds?: number };
  const name = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}.png`;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), Buffer.from(j.image, "base64"));
  return name;
}

const PROVIDERS: Provider[] = [
  ...(process.env.MODAL_TRYON_URL ? [{ name: "FASHN (own server)", supports: ["upper", "lower", "dress"] as GarmentKind[], run: modalTryOn }] : []),
  { name: "FASHN", supports: ["upper", "lower", "dress"], run: fashn },
  {
    name: "Leffa",
    supports: ["upper", "lower", "dress"],
    run: async (person, g) => {
      const c = await Client.connect("franciszzj/Leffa", { token });
      const r = await c.predict("/leffa_predict_vt", {
        src_image_path: handle_file(blob(person)),
        ref_image_path: handle_file(blob(g.file)),
        ref_acceleration: false,
        step: 30,
        scale: 2.5,
        seed: 42,
        vt_model_type: g.kind === "upper" ? "viton_hd" : "dress_code",
        vt_garment_type: g.kind === "upper" ? "upper_body" : g.kind === "lower" ? "lower_body" : "dresses",
        vt_repaint: false,
      });
      return saveResult(r.data);
    },
  },
  {
    name: "OOTDiffusion",
    supports: ["upper", "lower", "dress"],
    run: async (person, g) => {
      const c = await Client.connect("levihsu/OOTDiffusion", { token });
      const r = await c.predict("/process_dc", {
        vton_img: handle_file(blob(person)),
        garm_img: handle_file(blob(g.file)),
        category: g.kind === "upper" ? "Upper-body" : g.kind === "lower" ? "Lower-body" : "Dress",
        n_samples: 1,
        n_steps: 20,
        image_scale: 2,
        seed: -1,
      });
      // This demo returns a gallery: [{ image: { url } }]
      const d = r.data as { image?: { url?: string } }[][];
      return saveResult(d?.[0]?.[0]?.image ?? d?.[0]);
    },
  },
  {
    name: "IDM-VTON",
    supports: ["upper"],
    run: async (person, g) => {
      const c = await Client.connect("yisol/IDM-VTON", { token });
      const r = await c.predict("/tryon", {
        dict: { background: handle_file(blob(person)), layers: [], composite: null },
        garm_img: handle_file(blob(g.file)),
        garment_des: g.name,
        is_checked: true,
        is_checked_crop: false,
        denoise_steps: 30,
        seed: 42,
      });
      return saveResult(r.data);
    },
  },
];

/** Dress the person in each garment, one after another (bottom, then dress, then top layer). */
export async function freeTryOn(personFile: string, garments: Garment[]): Promise<{ file: string; used: string[]; skipped: string[] }> {
  const order: Record<GarmentKind, number> = { lower: 0, dress: 1, upper: 2 };
  const queue = [...garments].sort((a, b) => order[a.kind] - order[b.kind]).slice(0, 3);
  let current = personFile;
  const used: string[] = [];
  const skipped: string[] = [];
  for (const g of queue) {
    let done = false;
    for (const p of PROVIDERS.filter((x) => x.supports.includes(g.kind))) {
      try {
        current = await withTimeout(p.run(current, g), 240_000);
        used.push(`${g.name} (${p.name})`);
        done = true;
        break;
      } catch (e) {
        console.error(`[tryon] ${p.name} failed for ${g.name}:`, (e as Error).message);
      }
    }
    if (!done) skipped.push(g.name);
  }
  if (!used.length) throw new Error("The free try-on services are busy or down right now");
  return { file: current, used, skipped };
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timed out")), ms))]);
}
