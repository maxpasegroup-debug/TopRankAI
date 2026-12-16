import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import localFont from "next/font/local";
import { RevealProvider } from "@/components/platform/RevealProvider";
import { ThemeSync } from "@/components/theme/ThemeSync";
import { AppToaster } from "@/components/platform/AppToaster";
import { AppInstallProvider } from "@/components/platform/AppInstall";
import "./../styles/tailwind.css";
import "@/styles/choices.css";

// Fonts are vendored so the app does not need to reach Google Fonts at build or
// request time. The latin-ext files cover ₹ and other extended Latin glyphs.
const jakarta = localFont({
  src: [
    { path: "./fonts/plus-jakarta-sans-latin.woff2", weight: "200 800", style: "normal" },
  ],
  variable: "--font-jakarta",
  display: "swap",
  adjustFontFallback: false,
});

const jakartaExt = localFont({
  preload: false,
  src: [
    { path: "./fonts/plus-jakarta-sans-latin-ext.woff2", weight: "200 800", style: "normal" },
  ],
  variable: "--font-jakarta-ext",
  display: "swap",
  adjustFontFallback: false,
});

const bricolage = localFont({
  src: [
    { path: "./fonts/bricolage-grotesque-latin.woff2", weight: "200 800", style: "normal" },
  ],
  variable: "--font-bricolage",
  display: "swap",
  adjustFontFallback: false,
});

const bricolageExt = localFont({
  preload: false,
  src: [
    { path: "./fonts/bricolage-grotesque-latin-ext.woff2", weight: "200 800", style: "normal" },
  ],
  variable: "--font-bricolage-ext",
  display: "swap",
  adjustFontFallback: false,
});

import { EvaSupport } from "@/components/platform/EvaSupport";
import "@/styles/eva-support.css";

export const metadata: Metadata = {
  title: {
    default: "TopRank AI — Daily exam preparation for India",
    template: "%s · TopRank AI",
  },
  description:
    "Prepare for Indian competitive exams with timed practice papers, clear explanations and a study plan that fits your goals.",
  applicationName: "TopRank AI",
  appleWebApp: { capable: true, title: "TopRank AI", statusBarStyle: "default" },
  icons: { apple: "/brand/apple-touch-icon.png" },
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  openGraph: {
    title: "TopRank AI — Daily exam preparation for India",
    description:
      "Practise for Indian competitive exams, review your answers and track your progress with EVA.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf8f7" },
    { media: "(prefers-color-scheme: dark)", color: "#151113" },
  ],
};

const THEME_COOKIE = "toprank_theme";

function resolveTheme(value: string | undefined): "light" | "dark" | "system" {
  return value === "light" || value === "dark" ? value : "system";
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const store = await cookies();
  const theme = resolveTheme(store.get(THEME_COOKIE)?.value);

  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${jakarta.variable} ${jakartaExt.variable} ${bricolage.variable} ${bricolageExt.variable}`}
      data-theme={theme}
      suppressHydrationWarning
    >
      <body className="body-platform">
        <a className="tp-skip" href="#main">Skip to content</a>
        <AppInstallProvider>{children}</AppInstallProvider>
        <EvaSupport />
        <ThemeSync />
        <RevealProvider />
        <AppToaster />
      </body>
    </html>
  );
}
