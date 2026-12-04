// One-shot AI calls with structured JSON output (no chat history).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { client, MODEL, FALLBACK, systemBlocks, logUsage } from "./ai";
import { readBase64 } from "./files";
import { allPresets } from "./presets";
import { db, today, setKV, getKV } from "./db";
import { PROFILE } from "./profile";
import { langInstruction, REAL_THOUGHTS } from "./lang";
import { SKIN_INTERVAL_DAYS } from "./budget";

async function structured<T extends z.ZodType>(schema: T, content: Anthropic.Beta.BetaContentBlockParam[], effort: "low" | "medium" | "high" = "low"): Promise<z.infer<T>> {
  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 32000,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    system: systemBlocks(false),
    messages: [{ role: "user", content }],
    ...FALLBACK,
  });
  const t0 = Date.now();
  const res = await stream.finalMessage();
  logUsage("structured", res.usage, Date.now() - t0);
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
/** Caption styles used for A/B testing which kind of caption gets her more likes. */
export const CAPTION_STYLES = ["real_thoughts", "funny", "short_aesthetic", "question", "poetic"] as const;

export function styleStory(file: string, mode: "story" | "post", wish?: string) {
  const presets = allPresets();
  const schema = z.object({
    preset: z.enum(presets.map((p) => p.id) as [string, ...string[]]),
    layout: z.enum(["full", "polaroid", "framed"]),
    overlay_text: z.string().describe("max ~5 words, aesthetic, or empty string"),
    caption: z.string().describe("Instagram caption: her real thoughts about this moment"),
    caption_style: z.enum(CAPTION_STYLES).describe("style of `caption`"),
    caption_b: z.string().describe("an alternative caption in a clearly DIFFERENT style, for A/B testing"),
    caption_b_style: z.enum(CAPTION_STYLES),
    hashtags: z.array(z.string()),
    music_idea: z.string(),
    pose_or_reshoot_tip: z.string().describe("one tip to shoot the next photo more like the inspiration"),
    why: z.string(),
  });
  return structured(schema, [
    image(file),
    {
      type: "text",
      text: `Style this raw photo as an Instagram ${mode} matching the style guide. Presets (ref_* are learned from her inspiration, prefer them): ${presets.map((p) => `${p.id} (${p.label})`).join(", ")}.${wish ? ` Her wish: ${wish}` : ""}
${langInstruction()}
${REAL_THOUGHTS}`,
    },
  ]);
}

// ---------- Wardrobe ----------
const ClothItem = z.object({
  name: z.string().describe("short name e.g. 'beige linen shirt'"),
  type: z.enum(["top", "bottom", "dress", "saree", "kurta", "outerwear", "shoes", "bag", "accessory", "gymwear", "nightwear"]),
  colors: z.string(),
  style: z.enum(["casual", "ethnic", "party", "formal", "gym", "lounge"]),
  season: z.enum(["summer", "winter", "all"]),
  box: z
    .object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() })
    .describe("where this piece is in the photo, as fractions 0-1 of width/height (x,y = top-left). Whole photo = 0,0,1,1"),
});
export const ClothSchema = z.object({
  is_clothing: z.boolean().describe("false if the photo shows no clothing item, shoes, bag or accessory"),
  items: z.array(ClothItem).describe("every distinct wearable piece clearly visible: one entry for a single item; several for an outfit laid out or worn (e.g. top, jeans, shoes, bag). Skip tiny/unclear pieces."),
});
export function tagCloth(file: string) {
  return structured(ClothSchema, [image(file), { type: "text", text: "Tag the clothing in this photo from her wardrobe. If it is one item, return one entry. If it shows a whole outfit (laid out or worn), return each piece separately." }]);
}

/** Wardrobe items with wear stats from the outfit calendar. */
export function wardrobeWithStats() {
  return db
    .prepare(
      `SELECT w.id, w.name, w.type, w.colors, w.style, w.season, w.favorite, w.price,
        (SELECT COUNT(*) FROM outfit_calendar c, json_each(c.item_ids) j WHERE c.worn=1 AND j.value=w.id) AS wear_count,
        (SELECT MAX(c.date) FROM outfit_calendar c, json_each(c.item_ids) j WHERE c.worn=1 AND j.value=w.id) AS last_worn
       FROM wardrobe w ORDER BY w.id DESC`,
    )
    .all() as { id: number; name: string; type: string; colors: string; style: string; season: string; favorite: number; price: number | null; wear_count: number; last_worn: string | null }[];
}

export const OutfitSchema = z.object({
  outfits: z.array(z.object({ item_ids: z.array(z.number()), title: z.string(), why: z.string(), styling_tip: z.string() })),
  message: z.string().describe("short sweet note to her"),
});
export async function suggestOutfit(occasion: string, mood: string, date = today()) {
  const { forecastFor } = await import("./weather");
  const weather = await forecastFor(date).catch(() => null);
  const items = wardrobeWithStats();
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10)=? ORDER BY start").all(date);
  return structured(OutfitSchema, [
    {
      type: "text",
      text: `Outfit for ${date} in Regensburg. Weather: ${weather ? JSON.stringify(weather) : "unknown - assume the season"}.
Occasion: ${occasion || "her calendar for that day"}. Mood: ${mood || "unknown"}.
Her events that day: ${JSON.stringify(events)}
Wardrobe (use ONLY these ids; prefer favorites and pieces not worn recently, avoid repeating what she wore in the last 3 days): ${JSON.stringify(items)}
Suggest up to 3 complete outfits (top+bottom or dress/saree, plus outerwear if cold, shoes and a bag/accessory if available), weather-appropriate, in the style guide's aesthetic.`,
    },
  ]);
}

export const GapsSchema = z.object({
  summary: z.string(),
  missing_pieces: z.array(z.object({ item: z.string(), why: z.string(), new_outfits: z.number().describe("how many new outfits it unlocks"), approx_eur: z.number(), where: z.string() })),
  underused: z.array(z.string()).describe("items she owns but rarely wears, with how to style them"),
});
export function wardrobeGaps() {
  return structured(GapsSchema, [
    {
      type: "text",
      text: `Analyse Varsha's wardrobe for gaps. Items with wear stats: ${JSON.stringify(wardrobeWithStats())}
She lives in Regensburg (cold winters), is a student on a budget, likes her inspiration's aesthetic. Suggest up to 6 versatile, affordable pieces (H&M, Zara, Primark, C&A, Zalando, Vinted second-hand) that unlock the most new outfits, and how to wear underused pieces.`,
    },
  ]);
}

// ---------- Ideas with live trend research ----------
async function researchTrends(): Promise<string> {
  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 8 }],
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

/** Trend research is slow (web search): done once per day (also by the morning job) and reused. */
export async function warmTrends(): Promise<string> {
  const key = `trends:${today()}`;
  const cached = getKV<string>(key, "");
  if (cached) return cached;
  try {
    const t = await researchTrends();
    setKV(key, t);
    return t;
  } catch (e) {
    console.error("trend research failed", e);
    return "";
  }
}

export const IdeasSchema = z.object({
  story_today: z.array(z.object({ idea: z.string(), how: z.string(), text_overlay: z.string() })),
  posts_this_week: z.array(z.object({ day: z.string(), concept: z.string(), shot_list: z.string(), caption: z.string() })),
  reels: z.array(z.object({ hook: z.string(), concept: z.string(), script: z.string().describe("~1 minute 'real thoughts' voiceover script with shot list"), audio_style: z.string(), why_it_reaches: z.string() })),
  trend_notes: z.array(z.string()).describe("what's trending right now that these ideas use"),
});
export async function ideas(mood?: string): Promise<z.infer<typeof IdeasSchema>> {
  const events = db.prepare("SELECT title,start,category FROM events WHERE substr(start,1,10) BETWEEN ? AND date(?, '+7 day') ORDER BY start").all(today(), today());
  const trends = await warmTrends();
  const context = `Date: ${today()}. Mood: ${mood || "not said"}. Her week: ${JSON.stringify(events)}.
Current trends (from web research): ${trends || "unavailable"}
Her life: OTH student in Regensburg, Telugu girl from Tirupati living abroad, Luna the cat, McFit, skincare, outfits, part-time job. Realistic for a busy master's student, in her inspiration's style.
${langInstruction()}
${REAL_THOUGHTS}`;
  const S = IdeasSchema.shape;
  // Three smaller requests in parallel are much faster than one long answer.
  const [stories, posts, reels] = await Promise.all([
    structured(z.object({ story_today: S.story_today }), [{ type: "text", text: `${context}\nGive 3 story ideas for today.` }]),
    structured(z.object({ posts_this_week: S.posts_this_week }), [{ type: "text", text: `${context}\nGive a post plan for the next 7 days: 3-4 posts.` }]),
    structured(z.object({ reels: S.reels, trend_notes: S.trend_notes }), [{ type: "text", text: `${context}\nGive 3 reel ideas built on these trends, including at least one '1 minute real thoughts' reel, plus the trend notes you used.` }]),
  ]);
  return { ...stories, ...posts, ...reels };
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
        slide_thoughts: z.array(z.string()).describe("one short real thought per photo, same order as photo_numbers"),
        caption: z.string().describe("real-thoughts caption tying the post together"),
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
    text: `These are raw photos from Varsha's phone. Curate them like her inspiration would: pick only the best, flattering, on-aesthetic shots; group related ones into carousels (photo dumps are popular), make strong single posts, send leftovers to stories, skip the rest. Never post screenshots, documents or anything that looks private. Presets: ${presets.map((p) => `${p.id} (${p.label})`).join(", ")}. Follow the style guide.${wish ? ` Her wish: ${wish}` : ""}
${langInstruction()}
${REAL_THOUGHTS}`,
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

// ---------- Shortlist the best photos out of many (small previews) ----------
const ShortlistSchema = z.object({
  picks: z.array(z.object({ n: z.number().describe("1-based photo number"), score: z.number().describe("1-10 how post-worthy"), reason: z.string() })),
});
/** Returns indexes (0-based) of the best photos, best first. */
export async function shortlist(files: string[], keep = 30): Promise<{ index: number; score: number; reason: string }[]> {
  const BATCH = 80;
  const all: { index: number; score: number; reason: string }[] = [];
  for (let start = 0; start < files.length; start += BATCH) {
    const batch = files.slice(start, start + BATCH);
    const content: Anthropic.Beta.BetaContentBlockParam[] = [];
    batch.forEach((f, i) => content.push({ type: "text", text: `Photo ${i + 1}:` }, image(f)));
    content.push({
      type: "text",
      text: `Small previews from Varsha's gallery. Pick the photos worth posting on Instagram (in her inspiration's style): flattering, sharp, good light, nice moments, aesthetic places, outfits, food, Luna. Skip screenshots, documents, duplicates/bursts (keep the best one), blurry or unflattering shots, and anything private. Return up to ${Math.ceil(keep / Math.ceil(files.length / BATCH)) + 5} picks with a score.`,
    });
    const r = await structured(ShortlistSchema, content, "low");
    for (const p of r.picks) if (p.n >= 1 && p.n <= batch.length) all.push({ index: start + p.n - 1, score: p.score, reason: p.reason });
  }
  return all.sort((a, b) => b.score - a.score).slice(0, keep);
}

// ---------- Skincare products ----------
export const ProductSchema = z.object({
  is_product: z.boolean().describe("false if the photo does not show a skincare/beauty product"),
  name: z.string(),
  type: z.enum(["cleanser", "toner", "serum", "moisturizer", "sunscreen", "mask", "exfoliant", "retinoid", "eye", "lip", "tool", "makeup", "other"]),
  actives: z.string().describe("key actives, e.g. niacinamide 10%, or empty"),
  use_when: z.enum(["AM", "PM", "both", "weekly"]),
});
export function tagProduct(file: string) {
  return structured(ProductSchema, [image(file), { type: "text", text: "Identify this skincare/beauty product from her shelf." }]);
}

// ---------- Weekly schedule ----------
const SlotSchema = z.object({
  time: z.string().describe("HH:mm"),
  end: z.string().describe("HH:mm or empty"),
  kind: z.enum(["wake", "skincare", "breakfast", "meal", "content", "class", "work", "commute", "gym", "face_care", "study", "chores", "rest", "sleep"]),
  title: z.string(),
  details: z.string().describe("concrete: what exactly to do/eat/post"),
  content_idea: z.string().describe("story/post idea for this moment, or empty"),
});
export const WeekPlanSchema = z.object({
  days: z.array(z.object({ date: z.string().describe("YYYY-MM-DD"), headline: z.string(), slots: z.array(SlotSchema) })),
  weekly_tips: z.array(z.string()),
  grocery_list: z.array(z.string()).describe("for the breakfasts/meals in the plan"),
});
export async function weekPlan(weekStart: string) {
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);
  const weekEnd = end.toISOString().slice(0, 10);
  const events = db.prepare("SELECT title,start,end,category,notes FROM events WHERE substr(start,1,10) BETWEEN ? AND ? ORDER BY start").all(weekStart, weekEnd);
  const prefs = getKV<Record<string, string>>("routine_prefs", {});
  const products = db.prepare("SELECT name,type,actives,use_when FROM products").all();
  const lastPen = db.prepare("SELECT date FROM skincare WHERE treatment='dr_pen' ORDER BY date DESC LIMIT 1").get();
  const dates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
  const weekday = (d: string) => new Date(d).toLocaleDateString("en-GB", { weekday: "long" });
  // Decide gym days up front so the 7 parallel day plans agree with each other.
  const gymDays = prefs.gym_days || "Monday, Wednesday, Friday and Saturday (evening or after class)";
  const context = `Varsha's week ${weekStart} to ${weekEnd} (Europe/Berlin).
Fixed commitments this week (classes, exams, work shifts - work is busy time, no content during work): ${JSON.stringify(events)}
Her preferences: ${JSON.stringify(prefs)}. Gym days this week: ${gymDays}.
Her skincare products: ${JSON.stringify(products)} (AM/PM routines only from these plus SPF; if none, suggest basics). Last Dr. Pen session: ${JSON.stringify(lastPen)}; interval ~${SKIN_INTERVAL_DAYS} days - no actives 48h after a session.
She feels a bit insecure about gaining weight and a light double chin: be kind and practical (protein, veggies, less late salty food, water, walking, strength training, sleep, posture, flattering camera angles). Never shame; frame it as glow, energy and confidence.`;

  const DaySchema = z.object({ headline: z.string(), slots: z.array(SlotSchema), ingredients: z.array(z.string()).describe("2-4 main groceries for this day's meals, short generic names like 'eggs', 'oats', 'spinach'") });
  const TipsSchema = z.object({ weekly_tips: z.array(z.string()) });

  // Plan the 7 days in parallel (much faster than one long answer), plus weekly tips.
  const [days, tips] = await Promise.all([
    Promise.all(
      dates.map((date) =>
        structured(DaySchema, [
          {
            type: "text",
            text: `${context}
Plan ONLY ${weekday(date)} ${date}, from wake-up to sleep. Include: wake time; AM skincare; breakfast idea (quick, protein-rich, student budget, Indian + German supermarket options) with a story idea; commute; that day's classes with a "what to post from uni" idea; that day's work shifts as busy blocks; an "on the way home" post idea; gym if it's a gym day, otherwise a walk; dinner; PM skincare; 5-min face care (posture check, chin tucks, gentle jaw/neck stretches, lymphatic face massage or gua sha); wind-down and 7.5-8h sleep. Leave realistic gaps. ${["Saturday", "Sunday"].includes(weekday(date)) ? "Weekend: lighter, with one outing idea in Regensburg." : ""}
${langInstruction().replace("captions, thoughts, overlay text and reel scripts", "content_idea captions")} Keep titles/details in simple English.`,
          },
        ]),
      ),
    ),
    structured(TipsSchema, [{ type: "text", text: `${context}\nGive 4-6 short, kind, practical tips for this week (glow, energy, content consistency, sleep).` }]),
  ]);

  const grocery = [...new Map(days.flatMap((d) => d.ingredients).map((g) => [g.toLowerCase().trim(), g.trim()])).values()];
  return {
    days: days.map((d, i) => ({ date: dates[i], headline: d.headline, slots: d.slots })),
    weekly_tips: tips.weekly_tips,
    grocery_list: grocery,
  } satisfies z.infer<typeof WeekPlanSchema>;
}

// ---------- Room & setup ----------
export const RoomSchema = z.object({
  rooms: z.array(z.object({ photo_number: z.number(), clean_up: z.array(z.string()), rearrange: z.array(z.string()), add_items: z.array(z.object({ item: z.string(), approx_eur: z.number(), why: z.string() })) })),
  photo_corner: z.string().describe("best spot in her home for photos/reels and how to style it"),
  lighting_placement: z.string(),
  posing_tips: z.array(z.string()).describe("flattering angles: camera slightly above eye level, chin forward and down, etc."),
});
export async function roomAdvice() {
  const photos = db.prepare("SELECT file FROM room_photos ORDER BY id DESC LIMIT 12").all() as { file: string }[];
  if (!photos.length) throw new Error("Upload some room photos first");
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  photos.forEach((p, i) => content.push({ type: "text", text: `Room photo ${i + 1}:` }, image(p.file)));
  content.push({ type: "text", text: "Her student room/flat in Regensburg. Give specific cleaning, decluttering and rearranging steps per photo, cheap decor additions (IKEA/Action/TEDi/Amazon.de prices), the best photo corner for aesthetic Instagram content, where to put lights, and posing tips for flattering photos at home." });
  return structured(RoomSchema, content, "low");
}

export const GearSchema = z.object({
  setups: z.array(z.object({
    tier: z.string().describe("e.g. Under 40 EUR / Under 80 EUR"),
    items: z.array(z.object({ name: z.string(), type: z.string(), approx_eur: z.number(), where: z.string(), why: z.string() })),
    total_eur: z.number(),
  })),
  how_to_set_up: z.array(z.string()),
  phone_camera_tips: z.array(z.string()),
});
export async function gearAdvice() {
  const runner = client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 5 }],
    messages: [{ role: "user", content: `Today is ${today()}. Search current Amazon.de / German store prices for: a budget ring light or soft LED panel for selfies/reels, and a phone tripod with Bluetooth remote that extends to standing height (~160cm+), good for an Android phone. Find 2-3 well-reviewed options in each, with prices in EUR. Reply with a compact list (name, price, store, key spec).` }],
    ...FALLBACK,
  });
  const found = await runner.runUntilDone();
  const notes = found.content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n");
  return structured(GearSchema, [{ type: "text", text: `Build two budget home photo setups (light + tripod) for Varsha's Instagram photos and reels at home, from these current options:\n${notes}\nPrefer soft, flattering light (key light slightly above eye level, angled ~45°). Prices are approximate; say where to buy.` }]);
}

// ---------- "Preview on me" with Claude only: her real photo + her real clothes ----------
// Claude can't generate photos, but it can locate her body regions in her full-body photo.
// The phone then places each garment's cut-out onto those regions (a photo collage of HER).
const Region = z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).describe("fractions 0-1 of photo width/height; x,y = top-left");
export const BodySchema = z.object({
  usable: z.boolean().describe("false if this is not a clear, front-facing, full-body photo of one person"),
  issue: z.string().describe("if not usable: what to fix (e.g. 'feet are cut off'); else empty"),
  torso: Region.describe("from shoulder line to waist, shoulder width - where a top/shirt goes"),
  outer: Region.describe("where a jacket/coat goes: shoulders to upper thigh, slightly wider than shoulders incl. arms"),
  legs: Region.describe("from waist to ankles, hip width - where pants/skirt go"),
  dress: Region.describe("from shoulders to knees/ankles - where a dress, saree or long kurta goes"),
  feet: Region.describe("both feet - where shoes go"),
  hand: Region.describe("near one hand/hip - where a bag goes"),
});
export async function bodyRegions(file: string) {
  const key = `body:${file}`;
  const cached = getKV<z.infer<typeof BodySchema> | null>(key, null);
  if (cached) return cached;
  const r = await structured(BodySchema, [
    image(file),
    { type: "text", text: "Locate this person's body regions precisely for placing clothing cut-outs over the photo (virtual try-on collage). Use the person's actual proportions." },
  ]);
  setKV(key, r);
  return r;
}

// ---------- Story captions (quick) ----------
export const StoryCaptionsSchema = z.object({
  captions: z.array(z.object({ vibe: z.enum(["cute", "funny", "aesthetic", "deep", "flirty", "minimal"]), text: z.string().describe("short story caption, max ~8 words, may include 1 emoji") })),
  music: z.array(z.string()).describe("2-3 song ideas that fit"),
  sticker_ideas: z.array(z.string()).describe("2-3 Instagram sticker ideas: poll/question/quiz/slider with the exact text"),
});
export function storyCaptions(file: string, vibe?: string) {
  return structured(StoryCaptionsSchema, [
    image(file),
    { type: "text", text: `Give 6 short Instagram STORY captions for this photo, one per vibe (cute, funny, aesthetic, deep, flirty, minimal).${vibe ? ` She wants: ${vibe}.` : ""} Specific to what's in the photo, not generic quotes. ${langInstruction()}` },
  ]);
}

// ---------- Rate my outfit ----------
export const RateSchema = z.object({
  score: z.number().describe("1-10, honest but kind"),
  vibe: z.string().describe("2-4 word name for the look"),
  what_works: z.array(z.string()),
  one_fix: z.string().describe("the single change that would improve it most (styling, not her body)"),
  swap_item_ids: z.array(z.number()).describe("ids from her wardrobe that would make the fix, or empty"),
  photo_tip: z.string().describe("one tip for a better mirror/outfit photo"),
  sweet_line: z.string(),
});
export function rateOutfit(file: string, occasion?: string) {
  return structured(RateSchema, [
    image(file),
    {
      type: "text",
      text: `Rate this outfit for ${occasion || "her day"} (Regensburg, current season). Comment ONLY on clothes, colours, fit of the clothes, accessories, shoes, styling and photo - never on her body, weight, shape or face, and never suggest clothes to look slimmer, taller or to hide or flatter body parts (no words like slimming, figure, waist-defining for her body, hide, tummy, thighs). Be honest: if something doesn't work, say it kindly.
Her wardrobe (use only these ids for swaps): ${JSON.stringify(wardrobeWithStats().map(({ id, name, type }) => ({ id, name, type })))}`,
    },
  ]);
}

// ---------- Packing list ----------
export const PackSchema = z.object({
  outfits: z.array(z.object({ day: z.string(), occasion: z.string(), item_ids: z.array(z.number()), note: z.string() })),
  clothes: z.array(z.object({ item: z.string(), wardrobe_id: z.number().describe("her item id, or 0 if she doesn't own it"), qty: z.number() })),
  toiletries: z.array(z.string()),
  documents_and_tech: z.array(z.string()),
  tips: z.array(z.string()),
});
export async function packingList(p: { destination: string; from: string; to: string; purpose: string }) {
  const { tripWeather } = await import("./weather");
  const w = await tripWeather(p.destination, p.from, p.to).catch(() => ({ place: p.destination, days: [], note: "weather unavailable" }));
  const r = await structured(PackSchema, [
    {
      type: "text",
      text: `Packing list for Varsha: trip to ${w.place} from ${p.from} to ${p.to}. Purpose: ${p.purpose || "holiday"}.
Weather: ${w.days.length ? JSON.stringify(w.days) : w.note}
Her wardrobe (re-use pieces across outfits, pack light; use only these ids): ${JSON.stringify(wardrobeWithStats().map(({ id, name, type }) => ({ id, name, type })))}
She lives in Regensburg; for India trips remember gifts for family, adapters, medicines, and modest/ethnic outfits for family/temple visits. Gadgets she owns: ${PROFILE.gadgets.join(", ")} (Dr. Pen only if the trip is long).`,
    },
  ]);
  return { ...r, weather: w };
}

// ---------- Festival planner ----------
export const FestivalSchema = z.object({
  festivals: z.array(z.object({
    name: z.string(), date: z.string().describe("YYYY-MM-DD (first day)"), where: z.enum(["India / Telugu", "Germany / Bavaria", "both"]),
    outfit_idea: z.string(), outfit_item_ids: z.array(z.number()).describe("from her wardrobe, or empty"),
    story_idea: z.string(), post_idea: z.string(), prep: z.string().describe("what to prepare and how many days before"),
  })),
});
export async function festivalPlan() {
  const key = `festivals:${today().slice(0, 7)}`;
  const cached = getKV<z.infer<typeof FestivalSchema> | null>(key, null);
  if (cached) return cached;
  // Lunar festival dates move every year, so look them up live.
  const runner = client.beta.messages.toolRunner({
    model: MODEL, max_tokens: 16000, output_config: { effort: "low" },
    tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }],
    messages: [{ role: "user", content: `Today is ${today()}. Find the exact dates of festivals and events in the next 75 days that matter to a Telugu woman from Tirupati living in Regensburg, Germany: Indian/Telugu festivals (e.g. Sankranti/Pongal, Ugadi, Diwali, Dussehra, Holi, Rakhi, Vinayaka Chavithi - whichever fall in this window) and Bavarian/German ones (Christmas markets, Advent, Silvester, Fasching, Oktoberfest, Dult in Regensburg, Easter...). Reply with a compact list: name, date(s), one line.` }],
    ...FALLBACK,
  });
  const found = (await runner.runUntilDone()).content.filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text").map((b) => b.text).join("\n");
  const r = await structured(FestivalSchema, [
    {
      type: "text",
      text: `Upcoming festivals (from a live search):\n${found}\nFor each (max 8, soonest first), give an outfit idea (use her wardrobe ids where something fits: ${JSON.stringify(wardrobeWithStats().map(({ id, name, type, style }) => ({ id, name, type, style })))}), a story idea, a post idea in her inspiration's style, and prep notes. ${langInstruction()}`,
    },
  ]);
  setKV(key, r);
  return r;
}

// ---------- Monthly glow-up report summary ----------
export async function reportSummary(stats: unknown): Promise<string> {
  const r = await structured(z.object({ summary: z.string().describe("3-4 sentences, warm and proud, with one gentle goal for next month") }), [
    { type: "text", text: `Varsha's month in numbers: ${JSON.stringify(stats)}. Write her monthly glow-up summary. Celebrate wins, be kind about misses, never comment on her body.` },
  ]);
  return r.summary;
}

// ---------- Date ideas ("us") ----------
export const DateIdeasSchema = z.object({
  ideas: z.array(z.object({ title: z.string(), where: z.string(), cost: z.string().describe("e.g. free / ~€20 for two"), when: z.string(), why_cute: z.string() })),
});
export async function dateIdeas(mood: string, budget: string) {
  const { forecast } = await import("./weather");
  const w = await forecast().catch(() => []);
  return structured(DateIdeasSchema, [
    {
      type: "text",
      text: `Date ideas for Varsha and her boyfriend in Regensburg (and day trips nearby by Bayern ticket). Today ${today()}, next days' weather: ${JSON.stringify(w.slice(0, 7))}. Mood: ${mood || "any"}. Budget: ${budget || "student budget"}. Give 6 specific ideas (real places/events in or near Regensburg, indoor options if cold/rainy), include at least one free and one cozy at-home idea with Luna.`,
    },
  ]);
}
