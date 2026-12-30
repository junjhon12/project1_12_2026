import type { Metadata } from "next";
import type { ReactNode } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans, Press_Start_2P } from "next/font/google";
import { ColdStartBanner } from "@/components/ColdStartBanner";
import { Navbar } from "@/components/Navbar";
import { SessionProvider } from "@/components/SessionProvider";
// @ts-ignore - Next.js handles CSS imports through its bundler.
import "./globals.css";

const pressStart = Press_Start_2P({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-ds-pixel",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-ds-sans",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-ds-mono",
});

export const metadata: Metadata = {
  title: "Paldea & Kanto Provisions — DS Poké Mart",
  description:
    "Upscale farmers' market and butcher platform with cached PokéAPI metadata, perishable lot tracking, and atomic stock locking.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${pressStart.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <body className="min-h-screen bg-[#f4efe1] font-[var(--font-ds-sans)] text-[#182026] antialiased">
        <SessionProvider>
          <ColdStartBanner />
          <Navbar />
          <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-5 sm:px-6 sm:py-8">
            {children}
          </main>
        </SessionProvider>
      </body>
    </html>
  );
}