// Pinterest-style story looks. Rendered on her phone with <canvas> (no server image processing needed).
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

export const STORY_PRESETS: StoryPreset[] = [
  { id: "warm_film", label: "Warm Film", filter: "contrast(0.92) saturate(0.85) sepia(0.18) brightness(1.05)", tint: "rgba(255,190,140,0.12)", blend: "soft-light", grain: 0.18, vignette: 0.25, font: "italic 600 64px Georgia, serif", textColor: "#fff8ee" },
  { id: "creamy_beige", label: "Creamy Beige", filter: "contrast(0.85) saturate(0.7) brightness(1.1) sepia(0.25)", tint: "rgba(240,220,195,0.22)", blend: "screen", grain: 0.08, vignette: 0.1, font: "500 60px Georgia, serif", textColor: "#5b4636" },
  { id: "golden_hour", label: "Golden Hour", filter: "contrast(1.05) saturate(1.2) sepia(0.2) brightness(1.04) hue-rotate(-6deg)", tint: "rgba(255,170,60,0.16)", blend: "overlay", grain: 0.1, vignette: 0.3, font: "italic 600 66px Georgia, serif", textColor: "#fff3d6" },
  { id: "soft_pink", label: "Soft Pink", filter: "contrast(0.9) saturate(0.9) brightness(1.08)", tint: "rgba(255,182,193,0.18)", blend: "soft-light", grain: 0.06, vignette: 0.12, font: "500 60px 'Brush Script MT', cursive", textColor: "#fff" },
  { id: "moody_matte", label: "Moody Matte", filter: "contrast(0.88) saturate(0.6) brightness(0.92)", tint: "rgba(40,40,60,0.18)", blend: "multiply", grain: 0.22, vignette: 0.45, font: "300 58px 'Helvetica Neue', Arial, sans-serif", textColor: "#f2f2f2" },
  { id: "clean_bright", label: "Clean Bright", filter: "contrast(1.05) saturate(1.05) brightness(1.12)", grain: 0, vignette: 0, font: "600 56px 'Helvetica Neue', Arial, sans-serif", textColor: "#ffffff" },
  { id: "vintage_bw", label: "Vintage B&W", filter: "grayscale(1) contrast(1.15) brightness(1.02)", grain: 0.3, vignette: 0.4, font: "italic 500 62px Georgia, serif", textColor: "#ffffff" },
];

export const presetById = (id: string) => STORY_PRESETS.find((p) => p.id === id) ?? STORY_PRESETS[0];
