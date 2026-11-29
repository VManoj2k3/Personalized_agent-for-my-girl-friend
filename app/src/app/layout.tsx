import type { Metadata, Viewport } from "next";
import { Playfair_Display, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

// Elegant serif for headings, clean modern sans for everything else (self-hosted by Next at build time).
const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display", weight: ["500", "600", "700"], style: ["normal", "italic"] });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "600", "700"] });
import Nav from "@/components/Nav";
import RegisterSW from "@/components/RegisterSW";

export const metadata: Metadata = {
  title: "Varsha's Studio",
  description: "Stories, posts, plans and a little love - made for Varsha.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Varsha", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#faf5f0", viewportFit: "cover" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body className="antialiased">
        <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">{children}</main>
        <Nav />
        <RegisterSW />
      </body>
    </html>
  );
}
