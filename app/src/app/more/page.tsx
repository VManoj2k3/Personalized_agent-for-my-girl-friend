import Link from "next/link";

const ITEMS = [
  { href: "/style", icon: "🎨", title: "Style reference", sub: "Teach me @bhavanachowdaryy's look" },
  { href: "/dump", icon: "🗂️", title: "Photo dump → posts", sub: "Select lots of photos, get ready-made posts" },
  { href: "/ideas", icon: "💡", title: "Ideas", sub: "Stories today, posts this week, trending reels" },
  { href: "/grid", icon: "🔲", title: "Grid preview", sub: "Plan your feed + best time to post" },
  { href: "/week", icon: "🗓️", title: "My week", sub: "Daily schedule: wake-up to sleep, posts, skincare" },
  { href: "/setup", icon: "💡", title: "Room & photo setup", sub: "Room glow-up, budget light + tripod" },
  { href: "/wardrobe", icon: "👗", title: "Wardrobe", sub: "What should I wear? Try it on" },
  { href: "/expenses", icon: "💶", title: "Expenses", sub: "Spending & budgets" },
  { href: "/wellness", icon: "🏋️‍♀️", title: "Gym & Glow", sub: "McFit tracker, Dr. Pen log" },
  { href: "/memories", icon: "🫙", title: "Memory jar", sub: "Our photos & moments" },
  { href: "/settings", icon: "⚙️", title: "Settings", sub: "Notifications, Instagram, next date" },
];

export default function More() {
  return (
    <div className="space-y-3">
      <h1 className="title">More</h1>
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className="card flex items-center gap-3">
          <span className="text-3xl">{i.icon}</span>
          <span>
            <b className="block">{i.title}</b>
            <span className="text-sm text-muted">{i.sub}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
