// Server-side: all presets (custom first, so her inspiration's looks are the default suggestions).
import { getKV } from "./db";
import { BUILTIN_PRESETS, presetFromParams, type LookParams, type StoryPreset } from "./storyPresets";

export function allPresets(): StoryPreset[] {
  return [...getKV<LookParams[]>("custom_presets", []).map(presetFromParams), ...BUILTIN_PRESETS];
}
