"use client";
import { useEffect, useState } from "react";
import { BUILTIN_PRESETS, type StoryPreset } from "./storyPresets";

let cache: StoryPreset[] | null = null;

/** Built-in + custom (learned from Bhavana-style references) presets. */
export function usePresets() {
  const [list, setList] = useState<StoryPreset[]>(cache ?? BUILTIN_PRESETS);
  useEffect(() => {
    if (cache) return;
    fetch("/api/style").then((r) => r.json()).then((j) => { cache = j.presets; setList(j.presets); }).catch(() => {});
  }, []);
  return list;
}
