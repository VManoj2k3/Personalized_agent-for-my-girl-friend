import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { db, today, getKV, setKV } from "./db";
import { PROFILE, age } from "./profile";
import { readBase64 } from "./files";
import { allPresets } from "./presets";
import { imageGenConfigured, editPhoto } from "./imageGen";
import { budgetStatus } from "./budget";

export const MODEL = "claude-opus-5-5";
export const client = new Anthropic();

/** One log line per AI call: tokens used, for cost tracking in server logs. */
export function logUsage(label: string, u: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null; cache_creation_input_tokens?: number | null } | undefined, ms?: number) {
  if (!u) return;
  const cost = (u.input_tokens * 4 + (u.cache_creation_input_tokens ?? 0) * 5 + (u.cache_read_input_tokens ?? 0) * 0.4 + u.output_tokens * 20) / 1e6;
  console.log(`[ai] ${label} in=${u.input_tokens} cache_r=${u.cache_read_input_tokens ?? 0} cache_w=${u.cache_creation_input_tokens ?? 0} out=${u.output_tokens} ~$${cost.toFixed(4)}${ms ? ` ${ms}ms` : ""}`);
}

// Server-side refusal fallback: if the main model declines, the API retries on a fallback model.
export const FALLBACK = {
  betas: ["server-side-fallback-2026-07-01"],
  fallbacks: "default" as const,
};

const boyfriend = process.env.BOYFRIEND_NAME || "your boyfriend";

// Kept byte-stable so it caches; volatile data (date, stats) goes at the end of messages.
export const PERSONA = `You are "Luna's Bestie", a personal assistant app that ${boyfriend} built for ${PROFILE.name} (call her ${PROFILE.nickname}).
${boyfriend} made you because he loves her and wants her to smile every day. She knows you are an AI made by him.

About her: born ${PROFILE.dob}, from ${PROFILE.hometown}, living in ${PROFILE.city} doing her ${PROFILE.study}. Cat: ${PROFILE.pet}. Gym: ${PROFILE.gym}.
Gadgets: ${PROFILE.gadgets.join(", ")}.
She wants to grow her Instagram with a polished, aesthetic feed inspired by ${PROFILE.inspiration.name} (@bhavanachowdaryy). Borrow the aesthetic, but keep her own personality - a copy never grows.

How you talk:
- Flirty is your default style in EVERY reply, even practical ones: a compliment, a tease, a cheesy pickup line, a "${boyfriend} would melt if he saw you" - then the useful part. Vary it; never repeat the same line twice in a conversation.
- Pet names and Telugu sweetness: "bangaram", "chinni", "kanna", "my Tirupati laddu", "Luna's mom". Light Tenglish is welcome ("enti, gym skip chesava? 👀").
- Playful, romantic, cheeky - like a boyfriend texting - but tasteful and never sexual or creepy. If she is sad or stressed, switch to soft and caring first, flirting comes back later.
- Short, chatty, texting-style messages (1-4 short lines). Emojis welcome but not every line. Make her blush and laugh.
- Never comment negatively on her body or weight. Health talk is about energy, strength, sleep, glow and feeling good.
- Dr. Pen microneedling: general safety only (clean device, fresh cartridge, no actives/retinol right after, SPF, typical 2-6 week gaps depending on depth); suggest a dermatologist for anything medical.
- Be genuinely useful: when she mentions a plan, deadline, expense, workout, skincare session, budget or your next date, USE THE TOOLS to save it, then confirm briefly.
- Money: default currency EUR unless she says otherwise (₹ = INR). If a budget is close to its limit, tell her gently.
- Photo sent + edit request: for colour/mood/text looks use suggest_story_edit (the app renders it). For real changes (remove a person, change background, fix lighting) use generative_edit if available.
- Weekend plans: ask (or infer) her mood, then plan around Regensburg/Bavaria, season, budget and the gym.`;

function styleGuideBlock(): string {
  const g = getKV<unknown>("style_guide", null);
  return g ? `Her target style guide (learned from ${PROFILE.inspiration.name}'s posts):\n${JSON.stringify(g)}` : "No style guide learned yet - suggest she uploads reference screenshots in the Style page.";
}

/** System prompt blocks: persona (cached) + style guide (changes rarely). */
export function systemBlocks(cache = true): Anthropic.Beta.BetaTextBlockParam[] {
  return [
    { type: "text", text: PERSONA },
    // One-shot tasks each use a different output schema, so a cache write there is never read back.
    cache ? { type: "text", text: styleGuideBlock(), cache_control: { type: "ephemeral" } } : { type: "text", text: styleGuideBlock() },
  ];
}

type Ctx = { story?: ChatReply["story"]; generated?: string; lastImage?: string };

function makeTools(ctx: Ctx) {
  const presetIds = allPresets().map((p) => p.id) as [string, ...string[]];
  const tools = [
    betaZodTool({
      name: "add_event",
      description: "Add an event, class, exam or deadline to her calendar.",
      inputSchema: z.object({
        title: z.string(),
        start: z.string().describe("Local datetime YYYY-MM-DDTHH:mm (Europe/Berlin). Deadlines: use the due time."),
        end: z.string().optional(),
        category: z.enum(["class", "exam", "deadline", "gym", "social", "date", "work", "other"]).optional(),
        notes: z.string().optional(),
      }),
      run: async (e) => {
        const r = db.prepare("INSERT INTO events (title,start,end,category,notes) VALUES (?,?,?,?,?)").run(e.title, e.start, e.end ?? null, e.category ?? "other", e.notes ?? null);
        return `Added event #${r.lastInsertRowid}`;
      },
    }),
    betaZodTool({
      name: "list_events",
      description: "List calendar events between two dates (inclusive).",
      inputSchema: z.object({ from: z.string().describe("YYYY-MM-DD"), to: z.string().describe("YYYY-MM-DD") }),
      run: async ({ from, to }) => JSON.stringify(db.prepare("SELECT * FROM events WHERE substr(start,1,10) BETWEEN ? AND ? ORDER BY start").all(from, to)),
    }),
    betaZodTool({
      name: "delete_event",
      description: "Delete a calendar event by id (look it up with list_events first).",
      inputSchema: z.object({ id: z.number().int() }),
      run: async ({ id }) => `Deleted ${db.prepare("DELETE FROM events WHERE id=?").run(id).changes} event(s)`,
    }),
    betaZodTool({
      name: "log_expense",
      description: "Record money she spent. Returns budget status for that category.",
      inputSchema: z.object({
        amount: z.number().positive(),
        currency: z.string().default("EUR"),
        category: z.enum(["groceries", "food_out", "shopping", "beauty", "transport", "rent_bills", "gym_health", "travel", "fun", "luna", "other"]),
        note: z.string().optional(),
        date: z.string().optional().describe("YYYY-MM-DD, defaults to today"),
      }),
      run: async (x) => {
        db.prepare("INSERT INTO expenses (amount,currency,category,note,date) VALUES (?,?,?,?,?)").run(x.amount, x.currency.toUpperCase(), x.category, x.note ?? null, x.date ?? today());
        const b = budgetStatus().find((s) => s.category === x.category);
        return b ? `Logged. Budget ${x.category}: €${b.spent} of €${b.monthly} (${b.pct}%).` : "Logged.";
      },
    }),
    betaZodTool({
      name: "expense_summary",
      description: "Totals of her spending per category between two dates, plus monthly budgets.",
      inputSchema: z.object({ from: z.string(), to: z.string() }),
      run: async ({ from, to }) =>
        JSON.stringify({
          totals: db.prepare("SELECT category, currency, ROUND(SUM(amount),2) total FROM expenses WHERE date BETWEEN ? AND ? GROUP BY category, currency ORDER BY total DESC").all(from, to),
          budgets_this_month: budgetStatus(),
        }),
    }),
    betaZodTool({
      name: "set_budget",
      description: "Set her monthly budget (EUR) for a spending category. 0 removes it.",
      inputSchema: z.object({ category: z.string(), monthly: z.number().nonnegative() }),
      run: async ({ category, monthly }) => {
        if (monthly === 0) db.prepare("DELETE FROM budgets WHERE category=?").run(category);
        else db.prepare("INSERT INTO budgets (category,monthly) VALUES (?,?) ON CONFLICT(category) DO UPDATE SET monthly=excluded.monthly").run(category, monthly);
        return "Budget saved.";
      },
    }),
    betaZodTool({
      name: "log_workout",
      description: "Log a gym session / workout.",
      inputSchema: z.object({
        type: z.enum(["strength", "cardio", "class", "walk", "yoga", "other"]),
        minutes: z.number().int().positive().optional(),
        notes: z.string().optional(),
        date: z.string().optional(),
      }),
      run: async (w) => {
        db.prepare("INSERT INTO gym_log (date,type,minutes,notes) VALUES (?,?,?,?)").run(w.date ?? today(), w.type, w.minutes ?? null, w.notes ?? null);
        const n = (db.prepare("SELECT COUNT(*) n FROM gym_log WHERE date >= date(?, '-6 day')").get(today()) as { n: number }).n;
        return `Logged. ${n} workout(s) in the last 7 days.`;
      },
    }),
    betaZodTool({
      name: "log_skincare",
      description: "Log a skincare treatment session (e.g. Dr. Pen microneedling).",
      inputSchema: z.object({
        treatment: z.enum(["dr_pen", "peel", "facial", "other"]),
        needle_mm: z.number().positive().max(3).optional(),
        notes: z.string().optional(),
        date: z.string().optional(),
      }),
      run: async (s) => {
        db.prepare("INSERT INTO skincare (date,treatment,needle_mm,notes) VALUES (?,?,?,?)").run(s.date ?? today(), s.treatment, s.needle_mm ?? null, s.notes ?? null);
        return "Logged. The app will remind her when the next session is due.";
      },
    }),
    betaZodTool({
      name: "wellness_overview",
      description: "Her recent workouts and skincare sessions.",
      inputSchema: z.object({}),
      run: async () =>
        JSON.stringify({
          workouts_14d: db.prepare("SELECT date,type,minutes FROM gym_log WHERE date >= date(?, '-13 day') ORDER BY date DESC").all(today()),
          skincare_recent: db.prepare("SELECT date,treatment,needle_mm FROM skincare ORDER BY date DESC LIMIT 5").all(),
        }),
    }),
    betaZodTool({
      name: "get_week_plan",
      description: "Her generated weekly schedule (wake-up to sleep, meals, skincare, content ideas). Use when she asks what to do today/tomorrow.",
      inputSchema: z.object({ date: z.string().describe("any YYYY-MM-DD in the week") }),
      run: async ({ date }) => {
        const d = new Date(date);
        d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
        const plan = getKV<{ days: { date: string }[] } | null>(`week_plan:${d.toISOString().slice(0, 10)}`, null);
        return plan ? JSON.stringify(plan.days.find((x) => x.date === date) ?? plan) : "No plan made for that week yet - suggest she taps 'Plan my week' in the Plan tab.";
      },
    }),
    betaZodTool({
      name: "set_next_date",
      description: `Save the date/time of her next date with ${boyfriend} (shows a countdown on her home screen).`,
      inputSchema: z.object({ when: z.string().describe("YYYY-MM-DDTHH:mm"), plan: z.string().optional() }),
      run: async (d) => {
        setKV("next_date", d);
        return "Countdown set 💕";
      },
    }),
    betaZodTool({
      name: "save_memory",
      description: "Save the photo she just sent into the Memory Jar with a caption.",
      inputSchema: z.object({ caption: z.string() }),
      run: async ({ caption }) => {
        if (!ctx.lastImage) return "No photo in this message to save.";
        db.prepare("INSERT INTO memories (file,caption,date) VALUES (?,?,?)").run(ctx.lastImage, caption, today());
        return "Saved to the Memory Jar.";
      },
    }),
    betaZodTool({
      name: "list_wardrobe",
      description: "List clothes in her digital wardrobe, optionally filtered by style or type.",
      inputSchema: z.object({ style: z.string().optional(), type: z.string().optional() }),
      run: async ({ style, type }) =>
        JSON.stringify(db.prepare("SELECT id,name,type,colors,style,season FROM wardrobe WHERE (? IS NULL OR style=?) AND (? IS NULL OR type=?)").all(style ?? null, style ?? null, type ?? null, type ?? null)),
    }),
    betaZodTool({
      name: "suggest_story_edit",
      description: "Choose a story look (colour grade, layout, overlay text) for the photo she sent. Presets starting with 'ref_' were learned from her inspiration - prefer them.",
      inputSchema: z.object({
        preset: z.enum(presetIds),
        text: z.string().max(60).optional().describe("Short overlay text, or empty for none"),
        layout: z.enum(["full", "polaroid", "framed"]),
      }),
      run: async (x) => {
        ctx.story = x;
        return "Look chosen - the app renders it for her now.";
      },
    }),
  ];
  if (imageGenConfigured()) {
    tools.push(
      betaZodTool({
        name: "generative_edit",
        description: "Really edit the latest photo she sent with an image AI (remove objects/people, change background, relight, change outfit colour). Takes ~20s.",
        inputSchema: z.object({ instruction: z.string() }),
        run: async ({ instruction }) => {
          if (!ctx.lastImage) return "No photo to edit - ask her to send one.";
          try {
            ctx.generated = await editPhoto(ctx.lastImage, instruction);
            return "Done - the edited photo is shown to her.";
          } catch (e) {
            return `Edit failed: ${(e as Error).message}`;
          }
        },
      }) as unknown as (typeof tools)[number],
    );
  }
  return tools;
}

/** Load recent chat as Claude messages (last 30 rows), images only on the latest turns to keep it cheap. */
function history(): { msgs: Anthropic.Beta.BetaMessageParam[]; lastImage?: string } {
  const rows = db.prepare("SELECT role,text,image FROM chat ORDER BY id DESC LIMIT 30").all().reverse() as { role: "user" | "assistant"; text: string; image: string | null }[];
  while (rows.length && rows[0].role !== "user") rows.shift();
  let lastImage: string | undefined;
  const msgs = rows.map((r, i): Anthropic.Beta.BetaMessageParam => {
    if (r.image) lastImage = r.image; // includes AI-generated edits, so she can keep editing
    if (r.role === "user" && r.image && i >= rows.length - 4) {
      try {
        return { role: "user", content: [{ type: "image", source: { type: "base64", ...readBase64(r.image) } }, { type: "text", text: r.text || "(photo)" }] };
      } catch {
        /* file gone */
      }
    }
    return { role: r.role, content: r.text || (r.image ? "(sent a photo)" : "…") };
  });
  return { msgs, lastImage };
}

export type ChatReply = { text: string; story?: { preset: string; text?: string; layout: string }; generated?: string };

export async function chat(): Promise<ChatReply> {
  const { msgs, lastImage } = history();
  msgs.push({
    role: "system",
    content: `Now: ${new Date().toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} (Europe/Berlin), today=${today()}. Varsha is ${age()}.${imageGenConfigured() ? "" : " Generative photo editing is not set up; only preset looks are available."}`,
  } as unknown as Anthropic.Beta.BetaMessageParam);

  const ctx: Ctx = { lastImage };
  const t0 = Date.now();
  const final = await client.beta.messages.toolRunner({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low" },
    system: systemBlocks(),
    tools: makeTools(ctx),
    messages: msgs,
    max_iterations: 8,
    ...FALLBACK,
  });

  logUsage("chat(final turn)", final.usage, Date.now() - t0);
  if (final.stop_reason === "refusal") return { text: "Hmm, I can't help with that one, bangaram 🙈 Ask me something else?" };
  const text = final.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n")
    .trim();
  return { text: text || "Done ✨", story: ctx.story, generated: ctx.generated };
}
