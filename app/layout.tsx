import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { Suspense } from "react";
import { BottomNav } from "@/components/layout/bottom-nav";
import { AnalyticsScripts } from "@/components/analytics/analytics-scripts";
import { AnalyticsTracker } from "@/components/analytics/analytics-tracker";
import { Toaster } from "@/components/ui/toaster";
import { BRAND_NAME, DEFAULT_OG_IMAGE, getSiteUrl } from "@/lib/utils/site";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({
  variable: "--font-inter",
  display: "swap",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  display: "swap",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const siteUrl = getSiteUrl();
const defaultTitle = `${BRAND_NAME} | Editorial Luxury`;
const defaultDescription =
  "Luxury editorial commerce experience with curated picks, immersive product stories, and secure checkout.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: defaultTitle,
    template: `%s | ${BRAND_NAME}`,
  },
  description: defaultDescription,
  openGraph: {
    type: "website",
    url: siteUrl,
    title: defaultTitle,
    description: defaultDescription,
    siteName: BRAND_NAME,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${BRAND_NAME} editorial luxury`,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: defaultDescription,
    images: [DEFAULT_OG_IMAGE],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${inter.variable} ${playfair.variable} bg-background text-ink antialiased`}
      >
        <Providers>
          <Suspense fallback={null}>
            <AnalyticsTracker />
          </Suspense>
          <div className="min-h-screen bg-background text-ink">
            <div className="pb-20 md:pb-0">{children}</div>
            <BottomNav />
          </div>
          <Toaster />
        </Providers>
        <AnalyticsScripts />
      </body>
    </html>
  );
}
