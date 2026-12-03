import type { Metadata } from "next";

/**
 * The link preview (Open Graph and X cards): what X, WhatsApp, LinkedIn, Slack and iMessage show
 * when someone shares a Ledge link. The picture is public/site/share.png (1200 × 630), made from
 * the site's dark colours and the dark Home screenshot; retake it when the hero changes. Paths are
 * relative: the root layout's metadataBase (BETTER_AUTH_URL) makes them full addresses.
 */
export const SHARE_IMAGE = {
  url: "/site/share.png",
  width: 1200,
  height: 630,
  alt: "Ledge: your day and your money, in one calm place. Ledge's Home on a phone beside the words.",
};

export function shareMeta({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      type: "website",
      siteName: "Ledge",
      locale: "en_IN",
      url: path,
      title,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: { card: "summary_large_image", title, description, images: [SHARE_IMAGE] },
  };
}
