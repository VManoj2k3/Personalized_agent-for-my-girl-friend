// UI themes she can pick in Settings (colours + fonts). The CSS for each lives in globals.css.
export const THEMES = [
  { id: "blush", name: "Blush Editorial (old)", desc: "Rose + beige, Playfair & Plus Jakarta" },
  { id: "minimal", name: "Clean Minimal", desc: "White & black, Manrope" },
  { id: "sage", name: "Sage & Cream", desc: "Soft green, Fraunces & Nunito Sans" },
  { id: "lavender", name: "Lavender Dream", desc: "Lilac pastels, Quicksand" },
  { id: "midnight", name: "Midnight Glam", desc: "Dark with gold, Cormorant & Manrope" },
  { id: "pop", name: "Pink Pop", desc: "Bright pink, Poppins" },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];
export const isTheme = (t: unknown): t is ThemeId => THEMES.some((x) => x.id === t);
