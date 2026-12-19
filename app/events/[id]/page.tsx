import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";

import { AddToCalendar } from "@/components/posts/add-to-calendar";
import { PostCoverImage } from "@/components/posts/post-cover-image";
import { PostDateLabel } from "@/components/posts/post-date-label";
import { PostTypeBadge } from "@/components/posts/post-type-badge";
import { Button } from "@/components/ui/button";
import { PageLinkButton } from "@/components/ui/page-link-button";
import { jsonLd } from "@/lib/json-ld";
import { ogImages } from "@/lib/og-images";
import { isUpcomingPost } from "@/lib/post-date";
import { normalizeImageUrl } from "@/lib/post-display";
import { readPosts } from "@/lib/posts";

export const revalidate = 300;

const SITE_URL = "https://www.shadowrunfps.com";

// Each post is rendered the first time it is opened, then reused.
export function generateStaticParams() {
  return [];
}

async function loadPost(id: string) {
  const posts = await readPosts();
  return posts.find((post) => post._id === id && post.published !== false) ?? null;
}

function excerpt(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length <= 160 ? line : `${line.slice(0, 157).trimEnd()}...`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const post = await loadPost((await params).id);
  if (!post) {
    return { title: "Post not found", robots: { index: false, follow: true } };
  }
  const description =
    excerpt(post.description) || `${post.title}, from the Shadowrun FPS community.`;
  const path = `/events/${post._id}`;
  const cover = normalizeImageUrl(post.imageUrl);
  const images = cover ? [{ url: cover, alt: post.title }] : ogImages("events");

  return {
    title: post.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${post.title} | Shadowrun FPS`,
      description,
      url: `${SITE_URL}${path}`,
      siteName: "Shadowrun FPS",
      locale: "en_US",
      type: "article",
      publishedTime: post.datePublished || undefined,
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: `${post.title} | Shadowrun FPS`,
      description,
      images,
    },
  };
}

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const post = await loadPost((await params).id);
  if (!post) notFound();

  const path = `/events/${post._id}`;
  const cover = normalizeImageUrl(post.imageUrl);
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: "Events", item: `${SITE_URL}/events` },
        { "@type": "ListItem", position: 3, name: post.title, item: `${SITE_URL}${path}` },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": post.type === "NEWS" ? "NewsArticle" : "Article",
      headline: post.title,
      datePublished: post.datePublished || undefined,
      dateModified: post.updatedAt,
      author: { "@type": "Person", name: post.author },
      image: cover ? new URL(cover, SITE_URL).href : undefined,
      mainEntityOfPage: `${SITE_URL}${path}`,
    },
  ];

  return (
    <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4 px-3 pb-10 pt-4 sm:px-6 sm:pt-8">
      {structuredData.map((schema) => (
        <script
          key={schema["@type"]}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
        />
      ))}
      <Link
        href="/events"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        All events and news
      </Link>
      <article className="space-y-4">
        {cover ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-muted">
            <PostCoverImage
              imageUrl={post.imageUrl}
              alt={post.title}
              sizes="(max-width: 768px) 100vw, 768px"
              priority
            />
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <PostTypeBadge type={post.type} />
          <PostDateLabel
            post={post}
            pattern="MMMM d, yyyy"
            className="text-sm text-muted-foreground"
          />
        </div>
        <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{post.title}</h1>
        <p className="text-sm text-muted-foreground">By {post.author}</p>
        {post.description ? (
          <p className="whitespace-pre-line break-words text-base leading-relaxed text-foreground/90">
            {post.description}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {post.link ? (
            <Button asChild size="sm">
              <a href={post.link} target="_blank" rel="noopener noreferrer">
                Open link
                <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only"> (opens in new tab)</span>
              </a>
            </Button>
          ) : null}
          <PageLinkButton path={path} />
          {isUpcomingPost(post) ? <AddToCalendar post={post} /> : null}
        </div>
      </article>
    </div>
  );
}
