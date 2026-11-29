"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/story", label: "Studio", icon: "📸" },
  { href: "/chat", label: "Chat", icon: "💬" },
  { href: "/week", label: "Plan", icon: "🗓️" },
  { href: "/more", label: "More", icon: "✨" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))]">
      <ul
        className="mx-auto flex max-w-md items-center justify-around rounded-full border px-1.5 py-1.5"
        style={{ background: "var(--card)", borderColor: "var(--line)", boxShadow: "var(--shadow)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)" }}
      >
        {TABS.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href) || (t.href === "/week" && path.startsWith("/calendar"));
          return (
            <li key={t.href} className="flex-1">
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`flex flex-col items-center rounded-full py-1.5 text-[10.5px] font-medium transition ${on ? "bg-accent-soft text-accent" : "text-muted"}`}
              >
                <span className={`text-lg leading-none transition ${on ? "scale-110" : ""}`}>{t.icon}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
