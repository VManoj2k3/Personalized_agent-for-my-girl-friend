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
    handle: "@bhavanachowdaryy",
    // From her podcast "Voice notes from Bhav" (Apple Podcasts / Rephonic, checked Nov 2026).
    about: "Indian woman living abroad for ~7 years, based in the UK (Edinburgh). Works full-time, has cats, goes to the gym, makes content. Also runs a podcast (Voice notes from Bhav) and a Substack (Bhav is typing...).",
    contentPillars: [
      "immigrant / living-abroad life: moving, homesickness, flights home, things you stop explaining abroad",
      "loneliness abroad and how she turned it around; friendships abroad",
      "self-love, boundaries, the power of being disliked, green flags",
      "'soft life, but make it real' - rest, balancing hustle and heart",
      "family and India: Amma's cooking, grandma, going home",
      "lessons for your 20s, journaling, introvert-friendly productivity",
    ],
    voice: "warm, gentle, calm, like a cozy voice note to a friend; honest over picture-perfect. Examples: 'Think of this as a cozy chat with a friend.' / 'Because hustle is good but heart keeps you grounded.' / 'It's not picture-perfect, but it's real, and that's what makes it beautiful.'",
    // Visual style is NOT verified yet: Instagram blocks automated access.
    // Upload screenshots in the app (More -> Style reference) to learn the real grading.
    styleNotes: [
      "unverified starting guess: cozy, soft, warm tones that match her 'soft life' voice",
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
