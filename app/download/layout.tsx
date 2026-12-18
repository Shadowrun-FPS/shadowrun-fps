import type { Metadata } from "next";

import { DocHero } from "@/components/doc-hero";
import { ogImages } from "@/lib/og-images";
import { LAUNCHER_INSTALLER_SCHEMA_URL } from "@/lib/download-urls";
import { jsonLd } from "@/lib/json-ld";

export const metadata: Metadata = {
  title: {
    absolute: "Download Shadowrun FPS for PC (2007)",
  },
  alternates: {
    canonical: "/download",
  },
  description:
    "Download Shadowrun 1.5, the free community release of the 2007 FASA Studio shooter for PC. Sign in with Discord to play.",
  openGraph: {
    title: "Download Shadowrun FPS for PC (2007)",
    description:
      "Download Shadowrun 1.5, the free community release of the 2007 FASA Studio shooter for PC. Sign in with Discord to play.",
    images: ogImages("download"),
    url: "https://www.shadowrunfps.com/download",
    siteName: "Shadowrun FPS",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Download Shadowrun FPS for PC (2007)",
    description:
      "Download Shadowrun 1.5, the free community release of the 2007 FASA Studio shooter for PC. Sign in with Discord to play.",
    images: ogImages("download"),
  },
};

export default function DownloadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DocHero />
      {/* Schema data for the download page */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd({
            "@context": "https://schema.org",
            "@type": "SoftwareApplication",
            name: "Shadowrun FPS Launcher",
            alternateName: "Shadowrun 1.5",
            applicationCategory: "GameApplication",
            operatingSystem: "Windows",
            offers: {
              "@type": "Offer",
              price: "0",
              priceCurrency: "USD",
            },
            downloadUrl: LAUNCHER_INSTALLER_SCHEMA_URL,
          }),
        }}
      />
      {children}
    </>
  );
}
