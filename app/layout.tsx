import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display, Geist_Mono } from "next/font/google";
import { ToastProvider } from "@/components/ui/Toast";
import PoolBackground from "@/components/ui/PoolBackground";
import LanguageProvider from "@/components/operations/LanguageProvider";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap" });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "The Ace Lounge",
  description: "Premium Snooker Lounge Management",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0B3B2C",
  width: "device-width",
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
        <PoolBackground />

        {isDemoMode && (
          <div
            role="status"
            className="relative z-50 text-center py-2 px-4 text-xs font-semibold tracking-wider uppercase"
            style={{ background: "rgba(212,175,55,0.18)", borderBottom: "1px solid rgba(212,175,55,0.35)", color: "#FDE68A" }}
          >
            ⚡ Demo Mode — 1 real second = 1 simulated minute
          </div>
        )}
        <LanguageProvider>
          <ToastProvider>
            {children}
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
