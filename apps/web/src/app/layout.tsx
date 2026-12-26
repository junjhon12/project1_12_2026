import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ColdStartBanner } from "@/components/ColdStartBanner";
import { Navbar } from "@/components/Navbar";
import { SessionProvider } from "@/components/SessionProvider";
// @ts-ignore - Next.js handles CSS imports through its bundler.
import "./globals.css";

export const metadata: Metadata = {
  title: "Paldea & Kanto Provisions — Multi-Vendor Marketplace",
  description:
    "Upscale farmers' market and butcher platform with cached PokéAPI metadata, perishable lot tracking, and atomic stock locking.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <ColdStartBanner />
          <Navbar />
          <main className="mx-auto min-h-[calc(100vh-4rem)] max-w-6xl px-4 py-6">
            {children}
          </main>
        </SessionProvider>
      </body>
    </html>
  );
}