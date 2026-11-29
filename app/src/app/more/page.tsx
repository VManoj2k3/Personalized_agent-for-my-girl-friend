import Link from "next/link";

const GROUPS: { title: string; items: { href: string; icon: string; title: string; sub: string }[] }[] = [
  {
    title: "Instagram",
    items: [
      { href: "/style", icon: "🎨", title: "Style reference", sub: "Teach me @bhavanachowdaryy's look" },
      { href: "/dump", icon: "🗂️", title: "Photo dump → posts", sub: "Lots of photos in, ready-made posts out" },
      { href: "/ideas", icon: "💡", title: "Ideas", sub: "Stories today, posts this week, trending reels" },
      { href: "/festivals", icon: "🪔", title: "Festival planner", sub: "Upcoming festivals: outfit, story & post ideas" },
      { href: "/grid", icon: "🔲", title: "Grid & insights", sub: "Plan your feed, best time to post, caption A/B" },
    ],
  },
  {
    title: "Style",
    items: [
      { href: "/wardrobe", icon: "👗", title: "Wardrobe", sub: "Closet, outfits, preview on me" },
      { href: "/rate", icon: "🪞", title: "Rate my outfit", sub: "Mirror selfie → honest score + one fix" },
      { href: "/pack", icon: "🧳", title: "Packing list", sub: "Trip outfits from your closet + weather" },
      { href: "/setup", icon: "💡", title: "Room & photo setup", sub: "Room glow-up, budget light + tripod" },
    ],
  },
  {
    title: "Life",
    items: [
      { href: "/week", icon: "🗓️", title: "My week", sub: "Daily schedule: wake-up to sleep" },
      { href: "/wellness", icon: "🏋️‍♀️", title: "Gym & Glow", sub: "McFit tracker, skincare log & shelf" },
      { href: "/expenses", icon: "💶", title: "Expenses", sub: "Spending & budgets" },
      { href: "/report", icon: "📊", title: "Glow-up report", sub: "Your month in numbers" },
    ],
  },
  {
    title: "Us",
    items: [
      { href: "/us", icon: "💕", title: "Us", sub: "Date ideas, wishlist, special dates" },
      { href: "/memories", icon: "🫙", title: "Memory jar", sub: "Our photos & moments" },
      { href: "/settings", icon: "⚙️", title: "Settings", sub: "Notifications, Instagram, language" },
    ],
  },
];

export default function More() {
  return (
    <div className="space-y-5">
      <h1 className="title">More</h1>
      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-[0.15em] text-muted" style={{ fontFamily: "var(--font-sans)" }}>{g.title}</h2>
          <div className="card divide-y divide-[var(--line)] p-0">
            {g.items.map((i) => (
              <Link key={i.href} href={i.href} className="flex items-center gap-3 px-4 py-3">
                <span className="text-2xl">{i.icon}</span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px]">{i.title}</b>
                  <span className="block truncate text-xs text-muted">{i.sub}</span>
                </span>
                <span className="text-muted">›</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
