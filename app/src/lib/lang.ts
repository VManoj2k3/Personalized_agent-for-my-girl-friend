import { getKV } from "./db";

export type ContentLang = "telugu" | "tenglish" | "mix" | "english";
export const LANGS: { id: ContentLang; label: string }[] = [
  { id: "english", label: "English" },
  { id: "mix", label: "Telugu + English mix" },
  { id: "tenglish", label: "Tenglish (Telugu in English letters)" },
  { id: "telugu", label: "తెలుగు (Telugu script)" },
];

// Default English: Varsha asked for English content, not Telugu.
export const contentLang = () => getKV<ContentLang>("content_lang", "english");

/** Instruction for any caption / script / overlay text the AI writes for her posts. */
export function langInstruction(): string {
  switch (contentLang()) {
    case "telugu":
      return "Write captions, thoughts, overlay text and reel scripts in natural spoken Telugu (Telugu script), the way a 23-year-old girl from Tirupati actually talks - not formal or bookish Telugu. Hashtags may be English.";
    case "tenglish":
      return "Write captions, thoughts, overlay text and reel scripts in Tenglish (Telugu written in English letters), casual and natural, like texting a friend.";
    case "mix":
      return "Write captions, thoughts and reel scripts as a natural Telugu-English mix: a Telugu line (Telugu script) plus an English line, or code-mixed the way Telugu girls abroad really talk. Keep overlay text short.";
    default:
      return "Write captions, thoughts, overlay text and reel scripts in natural, simple English.";
  }
}

export const REAL_THOUGHTS =
  "Caption style = 'real thoughts': honest, personal, a little vulnerable or funny, like a diary line or a 1-minute voice note - not generic quotes or ad copy. In a carousel each photo gets its own short thought (one per slide), and the caption ties them together.";
