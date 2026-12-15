import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Geist_Mono } from "next/font/google";
import "./globals.css";
import LanguageProvider from "@/components/operations/LanguageProvider";

const inter     = Inter({ variable: "--font-inter",     subsets: ["latin"], display: "swap" });
const playfair  = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: {
    default:  "The Ace Lounge",
    template: "%s · The Ace Lounge",
  },
  description: "Premium snooker club management — live table timing, billing, memberships and credit control.",
  manifest: "/manifest.json",
  openGraph: {
    title:       "The Ace Lounge",
    description: "Premium snooker club management.",
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "The Ace Lounge" }],
  },
  icons: {
    icon: [
      { url: "/favicon.ico",         sizes: "48x48", type: "image/png" },
      { url: "/icons/icon-192.png",  sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png",  sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: "#0B3B2C",
  width:      "device-width",
  initialScale: 1,
};

const isDemoMode = process.env.DEMO_MODE === "true";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} ${geistMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col text-text-primary antialiased">
        {/* ── Felt background overlay elements ── */}
        <div id="felt-vignette"   aria-hidden="true" />
        <div id="felt-rail-inner" aria-hidden="true" />
        <div className="pocket pocket-tl" aria-hidden="true" />
        <div className="pocket pocket-tr" aria-hidden="true" />
        <div className="pocket pocket-bl" aria-hidden="true" />
        <div className="pocket pocket-br" aria-hidden="true" />

        {isDemoMode && (
          <div
            role="status"
            className="relative z-50 text-center py-2 px-4 text-xs font-semibold tracking-wider uppercase"
            style={{ background: "rgba(212,175,55,0.15)", borderBottom: "1px solid rgba(212,175,55,0.3)", color: "#E8CE6A" }}
          >
            ⚡ Demo Mode — 1 real second = 1 simulated minute
          </div>
        )}
        <LanguageProvider>
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
