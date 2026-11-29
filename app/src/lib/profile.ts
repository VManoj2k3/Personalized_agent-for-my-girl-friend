// Everything the assistant knows about Varsha. Edit freely.
export const PROFILE = {
  name: "Varsha Kasula",
  nickname: "Varsha",
  dob: "2003-05-04",
  hometown: "Tirupati, India",
  city: "Regensburg, Germany",
  study: "Master's at OTH Regensburg",
  pet: "Luna (her cat)",
  gym: "McFit membership",
  gadgets: ["iPhone 17 Pro Max", "MacBook Air", "Android phone", "Dr. Pen (microneedling, skincare)", "Ray-Ban Meta glasses"],
  inspiration: {
    name: "Bhavana Chowdary",
    // Fill in after studying her feed. These drive the story/post style engine.
    styleNotes: [
      "warm, soft, slightly faded tones; lifted blacks; creamy highlights",
      "lots of natural light, golden hour, candid half-smiles",
      "minimal small serif or handwritten text on stories",
      "consistent colour palette across the grid: beige, cream, muted pastels",
      "mix of ethnic (sarees, kurtas) and western outfits",
    ],
  },
};

export function age(today = new Date()) {
  const d = new Date(PROFILE.dob);
  let a = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) a--;
  return a;
}
