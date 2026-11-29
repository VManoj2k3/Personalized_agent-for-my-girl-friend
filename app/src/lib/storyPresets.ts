// Pinterest-style story looks. Rendered on her phone with <canvas>.
// Built-in presets + custom presets learned from her style references (stored in kv "custom_presets").
export type StoryPreset = {
  id: string;
  label: string;
  filter: string;      // CSS/canvas filter
  tint?: string;       // rgba overlay blended on top
  blend?: GlobalCompositeOperation;
  grain?: number;      // 0..1
  vignette?: number;   // 0..1
  font: string;        // overlay text font
  textColor: string;
};

export const BUILTIN_PRESETS: StoryPreset[] = [
  { id: "warm_film", label: "Warm Film", filter: "contrast(0.92) saturate(0.85) sepia(0.18) brightness(1.05)", tint: "rgba(255,190,140,0.12)", blend: "soft-light", grain: 0.18, vignette: 0.25, font: "italic 600 64px Georgia, serif", textColor: "#fff8ee" },
  { id: "creamy_beige", label: "Creamy Beige", filter: "contrast(0.85) saturate(0.7) brightness(1.1) sepia(0.25)", tint: "rgba(240,220,195,0.22)", blend: "screen", grain: 0.08, vignette: 0.1, font: "500 60px Georgia, serif", textColor: "#5b4636" },
  { id: "golden_hour", label: "Golden Hour", filter: "contrast(1.05) saturate(1.2) sepia(0.2) brightness(1.04) hue-rotate(-6deg)", tint: "rgba(255,170,60,0.16)", blend: "overlay", grain: 0.1, vignette: 0.3, font: "italic 600 66px Georgia, serif", textColor: "#fff3d6" },
  { id: "soft_pink", label: "Soft Pink", filter: "contrast(0.9) saturate(0.9) brightness(1.08)", tint: "rgba(255,182,193,0.18)", blend: "soft-light", grain: 0.06, vignette: 0.12, font: "500 60px 'Brush Script MT', cursive", textColor: "#fff" },
  { id: "moody_matte", label: "Moody Matte", filter: "contrast(0.88) saturate(0.6) brightness(0.92)", tint: "rgba(40,40,60,0.18)", blend: "multiply", grain: 0.22, vignette: 0.45, font: "300 58px 'Helvetica Neue', Arial, sans-serif", textColor: "#f2f2f2" },
  { id: "clean_bright", label: "Clean Bright", filter: "contrast(1.05) saturate(1.05) brightness(1.12)", grain: 0, vignette: 0, font: "600 56px 'Helvetica Neue', Arial, sans-serif", textColor: "#ffffff" },
  { id: "vintage_bw", label: "Vintage B&W", filter: "grayscale(1) contrast(1.15) brightness(1.02)", grain: 0.3, vignette: 0.4, font: "italic 500 62px Georgia, serif", textColor: "#ffffff" },
];

/** Numeric look parameters the AI extracts from reference photos. */
export type LookParams = {
  id: string;
  label: string;
  brightness: number; contrast: number; saturate: number; sepia: number; hue_rotate_deg: number;
  tint_rgba: string; blend: "soft-light" | "overlay" | "screen" | "multiply";
  grain: number; vignette: number;
  font_family: "serif" | "serif-italic" | "sans" | "script"; text_color: string;
};

const FONTS = {
  "serif": "500 60px Georgia, serif",
  "serif-italic": "italic 600 64px Georgia, serif",
  "sans": "400 56px 'Helvetica Neue', Arial, sans-serif",
  "script": "500 64px 'Brush Script MT', cursive",
};

export function presetFromParams(p: LookParams): StoryPreset {
  return {
    id: p.id,
    label: `★ ${p.label}`,
    filter: `brightness(${p.brightness}) contrast(${p.contrast}) saturate(${p.saturate}) sepia(${p.sepia}) hue-rotate(${p.hue_rotate_deg}deg)`,
    tint: p.tint_rgba,
    blend: p.blend,
    grain: p.grain,
    vignette: p.vignette,
    font: FONTS[p.font_family] ?? FONTS.serif,
    textColor: p.text_color,
  };
}

export const findPreset = (list: StoryPreset[], id: string) => list.find((p) => p.id === id) ?? list[0];
