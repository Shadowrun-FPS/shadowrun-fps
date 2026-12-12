"use client";

import dynamic from "next/dynamic";
import { useSession } from "next-auth/react";

const FeaturedBroadcastEditor = dynamic(
  () =>
    import("@/components/featured-broadcast-editor").then(
      (m) => m.FeaturedBroadcastEditor
    ),
  { ssr: false }
);

/**
 * The public homepage must not read the session on the server, or Vercel
 * cannot cache it. Signed-in visitors load the editor here; it checks
 * content permission itself and renders nothing for everyone else.
 */
export function HomeClientExtras() {
  const { status } = useSession();

  if (status !== "authenticated") {
    return null;
  }

  return <FeaturedBroadcastEditor />;
}
