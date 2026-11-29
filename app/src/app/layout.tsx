import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Fraunces, Manrope, Nunito_Sans, Playfair_Display, Plus_Jakarta_Sans, Poppins, Quicksand } from "next/font/google";
import "./globals.css";
import Nav from "@/components/Nav";
import RegisterSW from "@/components/RegisterSW";
import { getKV } from "@/lib/db";
import { isTheme } from "@/lib/themes";

// Fonts for all themes (self-hosted by Next at build time; a browser only downloads the ones in use).
const playfair = Playfair_Display({ subsets: ["latin"], variable: "--f-playfair", weight: ["500", "600", "700"], style: ["normal", "italic"] });
const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--f-jakarta", weight: ["400", "500", "600", "700"] });
const manrope = Manrope({ subsets: ["latin"], variable: "--f-manrope", weight: ["400", "500", "600", "700", "800"] });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--f-fraunces", weight: ["500", "600", "700"], style: ["normal", "italic"] });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--f-nunito", weight: ["400", "600", "700"] });
const quicksand = Quicksand({ subsets: ["latin"], variable: "--f-quicksand", weight: ["400", "500", "600", "700"] });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], variable: "--f-cormorant", weight: ["500", "600", "700"], style: ["normal", "italic"] });
const poppins = Poppins({ subsets: ["latin"], variable: "--f-poppins", weight: ["400", "500", "600", "700"] });
const fontVars = [playfair, jakarta, manrope, fraunces, nunito, quicksand, cormorant, poppins].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Varsha's Studio",
  description: "Stories, posts, plans and a little love - made for Varsha.",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "Varsha", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f6f4ec", viewportFit: "cover" };
export const dynamic = "force-dynamic";

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const saved = getKV<string>("ui_theme", "sage");
  const theme = isTheme(saved) ? saved : "sage";
  return (
    <html lang="en" data-theme={theme} className={fontVars}>
      <body className="antialiased">
        <main className="mx-auto max-w-xl px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">{children}</main>
        <Nav />
        <RegisterSW />
      </body>
    </html>
  );
}
