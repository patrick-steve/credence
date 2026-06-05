import type { Metadata } from "next";
import { Instrument_Serif, Newsreader, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { TopNav } from "@/components/TopNav";

const display = Instrument_Serif({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-display",
  display: "swap",
});

const serif = Newsreader({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Credence — privacy-preserving credit decisioning",
  description:
    "A federated, differentially private credit-scoring model wired into a complete underwriting pipeline: policy rules, risk-based pricing, FCRA-style adverse-action notices, and a servicing state machine.",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon-96x96.png", sizes: "96x96", type: "image/png" },
      { url: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    title: "Credence — privacy-preserving credit decisioning",
    description:
      "A federated, differentially-private credit model wired into a complete underwriting pipeline: policy rules, risk-based pricing, FCRA-style adverse-action notices, servicing.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Credence — privacy-preserving credit decisioning. A journal-cover layout showing the title, a subtitle, and a thin-line architecture sketch of three banks feeding a federated server, an oracle, and an on-chain contract.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Credence — privacy-preserving credit decisioning",
    description:
      "Federated DP credit model + FCRA-shaped underwriting pipeline.",
    images: ["/twitter-image.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${display.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <TopNav />
        {children}
      </body>
    </html>
  );
}
