// One-shot AI calls with structured JSON output (no chat history).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { client, MODEL, FALLBACK, PERSONA } from "./ai";
import { readBase64 } from "./files";
import { STORY_PRESETS } from "./storyPresets";
import { db, today } from "./db";

async function structured<T extends z.ZodType>(schema: T, content: Anthropic.Beta.BetaContentBlockParam[], effort: "low" | "medium" = "low"): Promise<z.infer<T>> {
  const res = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    system: [{ type: "text", text: PERSONA, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content }],
    ...FALLBACK,
  });
  if (res.stop_reason === "refusal" || !res.parsed_output) throw new Error("AI could not produce a result");
  return res.parsed_output as z.infer<T>;
}

const image = (file: string): Anthropic.Beta.BetaContentBlockParam => ({ type: "image", source: { type: "base64", ...readBase64(file) } });

// ---------- Feature 1/2: story & post styling ----------
export const StyleSchema = z.object({
  preset: z.enum(STORY_PRESETS.map((p) => p.id) as [string, ...string[]]),
  layout: z.enum(["full", "polaroid", "framed"]),
  overlay_text: z.string().describe("max ~5 words, aesthetic, or empty string"),
  caption: z.string().describe("Instagram caption in her voice"),
  hashtags: z.array(z.string()),
  music_idea: z.string().describe("song/mood suggestion for the story or reel"),
  why: z.string().describe("one line on why this look suits the photo and her feed"),
});
export function styleStory(file: string, mode: "story" | "post", wish?: string) {
  return structured(StyleSchema, [
    image(file),
    {
      type: "text",
      text: `Style this raw photo as an Instagram ${mode} matching her inspiration's aesthetic. Presets: ${STORY_PRESETS.map((p) => `${p.id} (${p.label})`).join(", ")}.${wish ? ` Her wish: ${wish}` : ""}`,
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
Suggest up to 3 outfits.`,
    },
  ]);
}

// ---------- Feature 5: ideas ----------
export const IdeasSchema = z.object({
  story_today: z.array(z.object({ idea: z.string(), how: z.string(), text_overlay: z.string() })),
  posts_this_week: z.array(z.object({ day: z.string(), concept: z.string(), shot_list: z.string(), caption: z.string() })),
  reels: z.array(z.object({ hook: z.string(), concept: z.string(), audio_style: z.string(), why_it_reaches: z.string() })),
});
export function ideas(mood?: string) {
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10) BETWEEN ? AND date(?, '+7 day') ORDER BY start").all(today(), today());
  return structured(
    IdeasSchema,
    [
      {
        type: "text",
        text: `Date: ${today()}. Mood: ${mood || "not said"}. Her week: ${JSON.stringify(events)}.
Give 3 story ideas for today, a post plan for the next 7 days (3-4 posts, not daily), and 3 reel ideas built on current reel formats (trending audio styles, hooks in first 2s, Germany-student-life + Indian-girl-abroad niche, Luna the cat, gym, outfits). Keep it realistic for a busy master's student.`,
      },
    ],
    "medium",
  );
}
