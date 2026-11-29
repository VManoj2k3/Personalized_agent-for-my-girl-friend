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
    <nav className="fixed bottom-0 inset-x-0 z-20 border-t border-line bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-xl justify-around">
        {TABS.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href) || (t.href === "/week" && path.startsWith("/calendar"));
          return (
            <li key={t.href}>
              <Link href={t.href} className={`flex flex-col items-center px-3 py-2 text-[11px] ${on ? "text-accent" : "text-muted"}`}>
                <span className="text-xl leading-none">{t.icon}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
