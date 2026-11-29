// Free, realistic virtual try-on through public Hugging Face demos of open-source try-on models
// (Leffa, IDM-VTON, OOTDiffusion). No paid key needed. These demos are run by volunteers: they can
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

const PROVIDERS: Provider[] = [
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
        current = await withTimeout(p.run(current, g), 150_000);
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
