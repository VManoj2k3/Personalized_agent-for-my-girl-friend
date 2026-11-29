import Link from "next/link";

const ITEMS = [
  { href: "/ideas", icon: "💡", title: "Ideas", sub: "Stories today, posts this week, reels" },
  { href: "/wardrobe", icon: "👗", title: "Wardrobe", sub: "What should I wear?" },
  { href: "/expenses", icon: "💶", title: "Expenses", sub: "Where did my money go" },
  { href: "/health", icon: "🏃‍♀️", title: "Health", sub: "Steps, gym & glow" },
  { href: "/settings", icon: "⚙️", title: "Settings", sub: "Notifications, Instagram, iPhone steps" },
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
