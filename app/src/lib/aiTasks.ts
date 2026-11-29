// One-shot AI calls with structured JSON output (no chat history).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { client, MODEL, FALLBACK, systemBlocks } from "./ai";
import { readBase64 } from "./files";
import { allPresets } from "./presets";
import { db, today, setKV } from "./db";
import { PROFILE } from "./profile";

async function structured<T extends z.ZodType>(schema: T, content: Anthropic.Beta.BetaContentBlockParam[], effort: "low" | "medium" | "high" = "low"): Promise<z.infer<T>> {
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    system: systemBlocks(),
    messages: [{ role: "user", content }],
    ...FALLBACK,
  });
  const res = await stream.finalMessage();
  if (res.stop_reason === "refusal") throw new Error("AI declined");
  const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("");
  return schema.parse(JSON.parse(text));
}

const image = (file: string): Anthropic.Beta.BetaContentBlockParam => ({ type: "image", source: { type: "base64", ...readBase64(file) } });

// ---------- Learn Bhavana's style from reference screenshots ----------
const LookSchema = z.object({
  id: z.string().describe("snake_case id starting with ref_, e.g. ref_warm_cafe"),
  label: z.string().describe("2-3 word name"),
  brightness: z.number().describe("CSS filter, 0.7-1.3, 1 = unchanged"),
  contrast: z.number().describe("0.7-1.3"),
  saturate: z.number().describe("0-1.5"),
  sepia: z.number().describe("0-0.5"),
  hue_rotate_deg: z.number().describe("-20 to 20"),
  tint_rgba: z.string().describe("overlay colour like rgba(255,200,150,0.12)"),
  blend: z.enum(["soft-light", "overlay", "screen", "multiply"]),
  grain: z.number().describe("0-0.4"),
  vignette: z.number().describe("0-0.5"),
  font_family: z.enum(["serif", "serif-italic", "sans", "script"]),
  text_color: z.string().describe("hex"),
});
export const StyleGuideSchema = z.object({
  summary: z.string(),
  colour_palette: z.array(z.string()),
  lighting: z.string(),
  composition_and_poses: z.array(z.string()),
  outfits_and_styling: z.array(z.string()),
  story_formats: z.array(z.string()).describe("recurring story types and text/sticker styles"),
  post_formats: z.array(z.string()),
  caption_voice: z.string(),
  hashtag_and_tagging_habits: z.string(),
  grid_consistency_rules: z.array(z.string()),
  how_varsha_can_adapt_it: z.array(z.string()).describe("keep her own personality, Germany/student/Indian-abroad angle"),
  presets: z.array(LookSchema).describe("3-5 colour looks that reproduce the grading seen in the references"),
});

export async function analyzeStyle() {
  const refs = db.prepare("SELECT file, kind FROM style_refs ORDER BY id DESC LIMIT 20").all() as { file: string; kind: string }[];
  if (refs.length === 0) throw new Error("Upload some reference screenshots first");
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  refs.forEach((r, i) => {
    content.push({ type: "text", text: `Reference ${i + 1} (${r.kind}):` }, image(r.file));
  });
  content.push({
    type: "text",
    text: `These are screenshots of ${PROFILE.inspiration.name}'s Instagram posts and stories. Reverse-engineer her visual style precisely: colour grading, light, framing, poses, outfits, text styles, caption voice, grid rules. Then translate the grading into numeric presets for a canvas filter pipeline (brightness/contrast/saturate/sepia/hue-rotate + tint overlay + grain + vignette) that make a raw phone photo look like these.`,
  });
  const guide = await structured(StyleGuideSchema, content, "high");
  const { presets, ...rest } = guide;
  const fixed = presets.map((p, i) => ({ ...p, id: p.id.startsWith("ref_") ? p.id : `ref_${i}_${p.id}` }));
  setKV("style_guide", rest);
  setKV("custom_presets", fixed);
  return { ...rest, presets: fixed };
}

// ---------- Story / post styling ----------
export function styleStory(file: string, mode: "story" | "post", wish?: string) {
  const presets = allPresets();
  const schema = z.object({
    preset: z.enum(presets.map((p) => p.id) as [string, ...string[]]),
    layout: z.enum(["full", "polaroid", "framed"]),
    overlay_text: z.string().describe("max ~5 words, aesthetic, or empty string"),
    caption: z.string().describe("Instagram caption in her voice, following the style guide's caption voice"),
    hashtags: z.array(z.string()),
    music_idea: z.string(),
    pose_or_reshoot_tip: z.string().describe("one tip to shoot the next photo more like the inspiration"),
    why: z.string(),
  });
  return structured(schema, [
    image(file),
    {
      type: "text",
      text: `Style this raw photo as an Instagram ${mode} matching the style guide. Presets (ref_* are learned from her inspiration, prefer them): ${presets.map((p) => `${p.id} (${p.label})`).join(", ")}.${wish ? ` Her wish: ${wish}` : ""}`,
    },
  ]);
}

// ---------- Wardrobe ----------
export const ClothSchema = z.object({
  name: z.string().describe("short name e.g. 'beige linen shirt'"),
  type: z.enum(["top", "bottom", "dress", "saree", "kurta", "outerwear", "shoes", "accessory", "gymwear"]),
  colors: z.string(),
  style: z.enum(["casual", "ethnic", "party", "formal", "gym", "lounge"]),
  season: z.enum(["summer", "winter", "all"]),
});
export function tagCloth(file: string) {
  return structured(ClothSchema, [image(file), { type: "text", text: "Tag this clothing item from her wardrobe." }]);
}

export const OutfitSchema = z.object({
  outfits: z.array(z.object({ item_ids: z.array(z.number()), title: z.string(), why: z.string(), styling_tip: z.string() })),
  message: z.string().describe("short sweet note to her"),
});
export function suggestOutfit(occasion: string, mood: string) {
  const items = db.prepare("SELECT id,name,type,colors,style,season FROM wardrobe").all();
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10) BETWEEN ? AND date(?, '+2 day') ORDER BY start").all(today(), today());
  return structured(OutfitSchema, [
    {
      type: "text",
      text: `Today ${today()}, she is in Regensburg (consider the season/weather). Occasion: ${occasion || "check her calendar"}. Mood: ${mood || "unknown"}.
Upcoming events: ${JSON.stringify(events)}
Wardrobe (use only these ids): ${JSON.stringify(items)}
Suggest up to 3 outfits, in the style guide's outfit aesthetic where possible.`,
    },
  ]);
}

// ---------- Ideas with live trend research ----------
async function researchTrends(): Promise<string> {
  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 4 }],
    messages: [
      {
        role: "user",
        content: `Today is ${today()}. Search the web for what's trending on Instagram Reels right now (this month): trending audio/songs, reel formats and hooks, especially for Indian creators, fashion/lifestyle, student-abroad/Germany and cat content. Also any upcoming festivals or events in India and Bavaria in the next 2 weeks. Reply with a compact bullet list of findings only.`,
      },
    ],
    ...FALLBACK,
  });
  const final = await runner.runUntilDone();
  return final.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n");
}

export const IdeasSchema = z.object({
  story_today: z.array(z.object({ idea: z.string(), how: z.string(), text_overlay: z.string() })),
  posts_this_week: z.array(z.object({ day: z.string(), concept: z.string(), shot_list: z.string(), caption: z.string() })),
  reels: z.array(z.object({ hook: z.string(), concept: z.string(), audio_style: z.string(), why_it_reaches: z.string() })),
  trend_notes: z.array(z.string()).describe("what's trending right now that these ideas use"),
});
export async function ideas(mood?: string) {
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10) BETWEEN ? AND date(?, '+7 day') ORDER BY start").all(today(), today());
  let trends = "";
  try {
    trends = await researchTrends();
  } catch (e) {
    console.error("trend research failed", e);
  }
  return structured(
    IdeasSchema,
    [
      {
        type: "text",
        text: `Date: ${today()}. Mood: ${mood || "not said"}. Her week: ${JSON.stringify(events)}.
Current trends (from web research): ${trends || "unavailable"}
Give 3 story ideas for today, a post plan for the next 7 days (3-4 posts), and 3 reel ideas using these trends, in her inspiration's style, adapted to her life (OTH student in Regensburg, Indian girl abroad, Luna the cat, McFit, outfits). Realistic for a busy master's student.`,
      },
    ],
    "medium",
  );
}

// ---------- Photo dump -> post plan ----------
export async function planFromDump(files: string[], wish?: string) {
  const presets = allPresets();
  const schema = z.object({
    posts: z.array(
      z.object({
        type: z.enum(["single", "carousel"]),
        photo_numbers: z.array(z.number()).describe("1-based photo numbers, in slide order (carousel 2-10 photos)"),
        preset: z.enum(presets.map((p) => p.id) as [string, ...string[]]),
        layout: z.enum(["full", "framed"]),
        overlay_text: z.string().describe("usually empty for feed posts"),
        caption: z.string(),
        hashtags: z.array(z.string()),
        post_when: z.string().describe("suggested day/time this week"),
        why: z.string(),
      }),
    ),
    stories: z.array(z.object({ photo_number: z.number(), preset: z.enum(presets.map((p) => p.id) as [string, ...string[]]), layout: z.enum(["full", "polaroid", "framed"]), overlay_text: z.string() })).describe("leftover good photos better as stories"),
    skipped: z.array(z.object({ photo_number: z.number(), reason: z.string() })).describe("blurry, duplicates, unflattering, private (documents, screenshots)"),
    note: z.string().describe("short sweet note to her"),
  });
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  files.forEach((f, i) => content.push({ type: "text", text: `Photo ${i + 1}:` }, image(f)));
  content.push({
    type: "text",
    text: `These are raw photos from Varsha's phone. Curate them like her inspiration would: pick only the best, flattering, on-aesthetic shots; group related ones into carousels (photo dumps are popular), make strong single posts, send leftovers to stories, skip the rest. Never post screenshots, documents or anything that looks private. Presets: ${presets.map((p) => `${p.id} (${p.label})`).join(", ")}. Follow the style guide.${wish ? ` Her wish: ${wish}` : ""}`,
  });
  return structured(schema, content, "medium");
}

// ---------- Daily flirty push message ----------
export async function flirtyLine(context: string): Promise<string> {
  const res = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low" },
    system: systemBlocks(),
    messages: [{ role: "user", content: `Write ONE flirty, sweet push notification for Varsha (max 120 characters, 1 emoji, no quotes). Context: ${context}` }],
    ...FALLBACK,
  });
  const text = res.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("").trim();
  if (res.stop_reason === "refusal" || !text) throw new Error("no line");
  return text.slice(0, 160);
}
