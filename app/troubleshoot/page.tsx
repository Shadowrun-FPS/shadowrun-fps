import { Metadata } from "next";
import Link from "next/link";
import { DocLayout } from "@/components/layouts/doc-layout";
import { DocBulletItem, DocBulletList } from "@/components/docs/doc-bullet-list";
import { DocCallout } from "@/components/docs/doc-callout";
import { DocSection } from "@/components/docs/doc-section";
import { TroubleshootDiscordCta } from "@/components/docs/troubleshoot-discord-cta";
import { SectionTabs } from "@/components/docs/section-tabs";
import { ogImages } from "@/lib/og-images";
import { formatFaqAnswerText, getFaqsForTroubleshoot } from "@/lib/faqs";
import { FAQsSection } from "./faqs-section";
import { jsonLd } from "@/lib/json-ld";

const PAGE_TITLE = "Troubleshooting";
const PAGE_DESCRIPTION =
  "Shadowrun FPS fixes for common errors, controllers, and networking. Start with Common errors if you have a specific message or code.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  alternates: {
    canonical: "/troubleshoot",
  },
  openGraph: {
    title: "Troubleshooting | Shadowrun FPS",
    description: PAGE_DESCRIPTION,
    url: "https://www.shadowrunfps.com/troubleshoot",
    siteName: "Shadowrun FPS",
    locale: "en_US",
    type: "website",
    images: ogImages("troubleshooting"),
  },
  twitter: {
    card: "summary_large_image",
    title: "Troubleshooting | Shadowrun FPS",
    description: PAGE_DESCRIPTION,
    images: ogImages("troubleshooting"),
  },
};

/** Leaves room for the section tabs that stay on screen on phones. */
const SECTION = "max-md:scroll-mt-16";

export default async function TroubleshootPage() {
  const faqs = await getFaqsForTroubleshoot();

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: "https://www.shadowrunfps.com/",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Troubleshooting",
        item: "https://www.shadowrunfps.com/troubleshoot",
      },
    ],
  };

  const faqSchema =
    faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((faq) => ({
            "@type": "Question",
            name: faq.title,
            acceptedAnswer: {
              "@type": "Answer",
              text: formatFaqAnswerText(faq) || faq.title,
            },
          })),
        }
      : null;

  // The registry fix is an ordinary entry, so link to it and describe its steps.
  const registryFix = faqs.find((faq) => /pcid/i.test(faq.title));

  const howToSchema = registryFix?.list.length ? {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: "Fix PCID / GFWL registry conflicts for Shadowrun FPS",
    description:
      "Clear the local Games for Windows Live Xlive folder and reinstall GFWL when Shadowrun FPS has PCID or networking conflicts on PC.",
    step: registryFix.list.map((text, index) => ({
      "@type": "HowToStep",
      position: index + 1,
      text,
    })),
  } : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema) }}
      />
      {faqSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
        />
      ) : null}
      {howToSchema ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(howToSchema) }}
        />
      ) : null}
      <DocLayout>
        <article>
          <SectionTabs
            items={[
              { id: "errors", label: "Errors" },
              { id: "controller", label: "Controller" },
              { id: "getting-game", label: "Getting the game" },
              { id: "connection", label: "Connection" },
            ]}
          />

          <div className="space-y-10 sm:space-y-12 md:space-y-14">
            <DocSection id="errors" title="Common errors" className={SECTION}>
              <FAQsSection initialFaqs={faqs} />
            </DocSection>

            <DocSection id="controller" title="Controller setup" className={SECTION}>
              <div className="space-y-4 text-sm sm:text-base">
                  <div>
                    <p className="mb-2 font-semibold text-foreground">
                      Xbox controllers
                    </p>
                    <DocBulletList>
                      <DocBulletItem>Natively supported</DocBulletItem>
                      <DocBulletItem>
                        In the main menu, go to Settings &gt; Gamepad and set
                        the input to Gamepad
                      </DocBulletItem>
                    </DocBulletList>
                  </div>
                  <div>
                    <p className="mb-2 font-semibold text-foreground">
                      PlayStation and other controllers
                    </p>
                    <p className="mb-3 text-muted-foreground">
                      Any non-Xbox gamepad uses the steps below — Xbox
                      controllers are native once enabled in the main menu
                      (Switch Pro, generic PC pads, etc. follow the same
                      workflow as PlayStation).
                    </p>
                    <ol className="space-y-2">
                      <li className="flex items-start gap-2">
                        <span className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                          1
                        </span>
                        <span className="text-muted-foreground">
                          Add Shadowrun as Non-Steam Game
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                          2
                        </span>
                        <span className="text-muted-foreground">
                          Enable PlayStation Controller Support in Steam
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="mt-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                          3
                        </span>
                        <span className="text-muted-foreground">
                          Connect controller via USB or Bluetooth
                        </span>
                      </li>
                    </ol>
                  </div>
                  <DocCallout variant="warning" title="Main menu only">
                    <DocBulletList>
                      <DocBulletItem>
                        Controller settings can only be changed from the main
                        menu
                      </DocBulletItem>
                      <DocBulletItem>
                        You cannot switch input methods during a match
                      </DocBulletItem>
                    </DocBulletList>
                  </DocCallout>
              </div>
            </DocSection>

            <DocSection id="getting-game" title="Getting the game" className={SECTION}>
              <div className="grid gap-6 text-sm sm:grid-cols-2 sm:text-base">
                <div className="space-y-2.5">
                  <h3 className="font-semibold text-foreground">PC version</h3>
                    <p className="text-muted-foreground">
                      Install from the{" "}
                      <Link
                        href="/download"
                        className="font-medium text-primary underline-offset-4 hover:underline"
                      >
                        download page
                      </Link>
                      .
                    </p>
                    <DocBulletList>
                      <DocBulletItem>
                        Download the launcher and run the installer
                      </DocBulletItem>
                      <DocBulletItem>
                        Open the launcher and sign in with Discord
                      </DocBulletItem>
                      <DocBulletItem>
                        Follow the setup prompts, then click Play
                      </DocBulletItem>
                      <DocBulletItem>
                        Version 1.5 requires Discord server membership
                      </DocBulletItem>
                    </DocBulletList>
                </div>
                <div className="space-y-2.5">
                  <h3 className="font-semibold text-foreground">Xbox version</h3>
                    <a
                      href="https://www.xbox.com/en-US/games/store/shadowrun/bsnjbk3gbdt3"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mb-2 block font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Available on Xbox Store ($14.99)
                    </a>
                    <DocBulletList>
                      <DocBulletItem>
                        Xbox Live Gold required for public matchmaking
                      </DocBulletItem>
                      <DocBulletItem>
                        Private matches may be accessible without Gold
                      </DocBulletItem>
                    </DocBulletList>
                    <p className="pt-1 font-medium text-primary">
                      Game is most active in private lobbies
                    </p>
                </div>
              </div>
            </DocSection>

            <DocSection id="connection" title="Connection issues" className={SECTION}>
              <div className="text-sm sm:text-base">
                <DocBulletList>
                  <DocBulletItem>
                    Enable open NAT or UPnP in router settings
                  </DocBulletItem>
                  <DocBulletItem>
                    Verify open NAT status in Xbox Console Companion App
                  </DocBulletItem>
                  <DocBulletItem>
                    {registryFix ? (
                      <a
                        href={`#faq-${registryFix._id}`}
                        className="!min-h-0 !min-w-0 font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Check for PCID registry conflicts
                      </a>
                    ) : (
                      "Check for PCID registry conflicts"
                    )}
                  </DocBulletItem>
                  <DocBulletItem>
                    Contact ISP about Carrier Grade NAT (CGNAT)
                  </DocBulletItem>
                </DocBulletList>
              </div>
            </DocSection>

            <TroubleshootDiscordCta
              title="Still having issues?"
              description="If you’ve tried everything above, our Discord has experienced players who can help with your specific setup."
              buttonLabel="Get help on Discord"
            />
          </div>
        </article>
      </DocLayout>
    </>
  );
}
