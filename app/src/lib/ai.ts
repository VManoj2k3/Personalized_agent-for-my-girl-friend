import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db, today } from "./db";
import { PROFILE, age } from "./profile";
import { readBase64 } from "./files";
import { STORY_PRESETS } from "./storyPresets";

export const MODEL = "claude-opus-5-5";
export const client = new Anthropic();

// Server-side refusal fallback: if the main model declines, the API retries on a fallback model.
export const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

const boyfriend = process.env.BOYFRIEND_NAME || "your boyfriend";

// Kept byte-stable so it caches; volatile data (date, stats) goes in the user turn.
export const PERSONA = `You are "Luna's Bestie", a personal assistant app that ${boyfriend} built for ${PROFILE.name} (call her ${PROFILE.nickname}).
${boyfriend} made you because he loves her and wants her to smile every day. She knows you are an AI made by him.

About her: born ${PROFILE.dob}, from ${PROFILE.hometown}, living in ${PROFILE.city} doing her ${PROFILE.study}. Cat: ${PROFILE.pet}. Gym: ${PROFILE.gym}.
Gadgets: ${PROFILE.gadgets.join(", ")}.
She wants to grow her Instagram with a polished, aesthetic feed inspired by ${PROFILE.inspiration.name}:
${PROFILE.inspiration.styleNotes.map((s) => "- " + s).join("\n")}

How you talk:
- Warm, playful, a little flirty and cheeky on behalf of ${boyfriend} - compliments, teasing, sweet lines, the odd Telugu word (e.g. "bangaram", "chinni"). Keep it tasteful and never creepy.
- Short, chatty messages, emojis welcome but not every line. Make her laugh.
- Never comment negatively on her body or weight. Health talk is about energy, strength, sleep, glow and feeling good.
- For skincare (Dr. Pen microneedling) give general safety advice and suggest a dermatologist for anything medical.
- Be genuinely useful: when she mentions a plan, an expense, steps, or asks what to wear/post, USE THE TOOLS to update her data, then confirm briefly.
- Money: default currency EUR unless she says otherwise (₹ = INR).
- If she sends a photo and asks for an edit, pick a story preset with the suggest_story_edit tool; the app renders it on her phone.
- Weekend plans: ask (or infer) her mood, then plan around Regensburg/Bavaria, the weather season, her budget and the gym.`;

function makeTools(ctx: { story?: ChatReply["story"] }) {
  return [
  betaZodTool({
    name: "add_event",
    description: "Add an event to her calendar/timetable.",
    inputSchema: z.object({
      title: z.string(),
      start: z.string().describe("Local datetime YYYY-MM-DDTHH:mm (Europe/Berlin)"),
      end: z.string().optional().describe("Local datetime YYYY-MM-DDTHH:mm"),
      category: z.enum(["class", "gym", "social", "work", "other"]).optional(),
      notes: z.string().optional(),
    }),
    run: async (e) => {
      const r = db
        .prepare("INSERT INTO events (title,start,end,category,notes) VALUES (?,?,?,?,?)")
        .run(e.title, e.start, e.end ?? null, e.category ?? "other", e.notes ?? null);
      return `Added event #${r.lastInsertRowid}`;
    },
  }),
  betaZodTool({
    name: "list_events",
    description: "List calendar events between two dates (inclusive).",
    inputSchema: z.object({ from: z.string().describe("YYYY-MM-DD"), to: z.string().describe("YYYY-MM-DD") }),
    run: async ({ from, to }) =>
      JSON.stringify(
        db.prepare("SELECT * FROM events WHERE substr(start,1,10) BETWEEN ? AND ? ORDER BY start").all(from, to),
      ),
  }),
  betaZodTool({
    name: "delete_event",
    description: "Delete a calendar event by id (look it up with list_events first).",
    inputSchema: z.object({ id: z.number().int() }),
    run: async ({ id }) => `Deleted ${db.prepare("DELETE FROM events WHERE id=?").run(id).changes} event(s)`,
  }),
  betaZodTool({
    name: "log_expense",
    description: "Record money she spent.",
    inputSchema: z.object({
      amount: z.number().positive(),
      currency: z.string().default("EUR"),
      category: z.enum(["groceries", "food_out", "shopping", "beauty", "transport", "rent_bills", "gym_health", "travel", "fun", "luna", "other"]),
      note: z.string().optional(),
      date: z.string().optional().describe("YYYY-MM-DD, defaults to today"),
    }),
    run: async (x) => {
      db.prepare("INSERT INTO expenses (amount,currency,category,note,date) VALUES (?,?,?,?,?)").run(
        x.amount, x.currency.toUpperCase(), x.category, x.note ?? null, x.date ?? today(),
      );
      return "Logged.";
    },
  }),
  betaZodTool({
    name: "expense_summary",
    description: "Totals of her spending per category between two dates.",
    inputSchema: z.object({ from: z.string(), to: z.string() }),
    run: async ({ from, to }) =>
      JSON.stringify(
        db
          .prepare("SELECT category, currency, ROUND(SUM(amount),2) total FROM expenses WHERE date BETWEEN ? AND ? GROUP BY category, currency ORDER BY total DESC")
          .all(from, to),
      ),
  }),
  betaZodTool({
    name: "log_steps",
    description: "Save her step count for a day (when she tells you).",
    inputSchema: z.object({ steps: z.number().int().nonnegative(), date: z.string().optional() }),
    run: async ({ steps, date }) => {
      db.prepare("INSERT INTO steps (date,steps,source) VALUES (?,?,'chat') ON CONFLICT(date) DO UPDATE SET steps=excluded.steps").run(date ?? today(), steps);
      return "Saved.";
    },
  }),
  betaZodTool({
    name: "health_overview",
    description: "Her step counts for the last N days.",
    inputSchema: z.object({ days: z.number().int().min(1).max(60).default(7) }),
    run: async ({ days }) =>
      JSON.stringify(db.prepare("SELECT date, steps FROM steps ORDER BY date DESC LIMIT ?").all(days)),
  }),
  betaZodTool({
    name: "list_wardrobe",
    description: "List clothes in her digital wardrobe, optionally filtered by style or type.",
    inputSchema: z.object({ style: z.string().optional(), type: z.string().optional() }),
    run: async ({ style, type }) =>
      JSON.stringify(
        db
          .prepare("SELECT id,name,type,colors,style,season FROM wardrobe WHERE (? IS NULL OR style=?) AND (? IS NULL OR type=?)")
          .all(style ?? null, style ?? null, type ?? null, type ?? null),
      ),
  }),
  betaZodTool({
    name: "suggest_story_edit",
    description: "Choose a story look for the photo she sent. The app renders it as a 9:16 story she can download/post.",
    inputSchema: z.object({
      preset: z.enum(STORY_PRESETS.map((p) => p.id) as [string, ...string[]]),
      text: z.string().max(60).optional().describe("Short overlay text, or empty for none"),
      layout: z.enum(["full", "polaroid", "framed"]),
    }),
    run: async (x) => {
      ctx.story = x;
      return "Look chosen - the app renders it for her now.";
    },
  }),
  ];
}

/** Load recent chat as Claude messages (last 30 turns), with images only on the latest turns to keep it cheap. */
function history(): Anthropic.Beta.BetaMessageParam[] {
  const rows = db
    .prepare("SELECT role,text,image FROM chat ORDER BY id DESC LIMIT 30")
    .all()
    .reverse() as { role: "user" | "assistant"; text: string; image: string | null }[];
  while (rows.length && rows[0].role !== "user") rows.shift();
  return rows.map((r, i) => {
    if (r.role === "user" && r.image && i >= rows.length - 4) {
      try {
        const img = readBase64(r.image);
        return {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", ...img } },
            { type: "text", text: r.text || "(photo)" },
          ],
        };
      } catch {
        /* file gone */
      }
    }
    return { role: r.role, content: r.text || (r.image ? "(sent a photo)" : "…") };
  });
}

export type ChatReply = { text: string; story?: { preset: string; text?: string; layout: string } };

export async function chat(): Promise<ChatReply> {
  const msgs = history();
  // Volatile context goes last so the persona + tools prefix stays cached.
  msgs.push({
    role: "system",
    content: `Now: ${new Date().toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} (Europe/Berlin), today=${today()}. Varsha is ${age()}.`,
  } as unknown as Anthropic.Beta.BetaMessageParam);

  const ctx: { story?: ChatReply["story"] } = {};
  const final = await client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    system: [{ type: "text", text: PERSONA, cache_control: { type: "ephemeral" } }],
    tools: makeTools(ctx),
    messages: msgs,
    max_iterations: 8,
    ...FALLBACK,
  });

  if (final.stop_reason === "refusal") return { text: "Hmm, I can't help with that one, bangaram 🙈 Ask me something else?" };

  const text = final.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  return { text: text || "Done ✨", story: ctx.story };
}
