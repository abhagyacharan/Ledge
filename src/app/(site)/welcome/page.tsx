import type { Metadata } from "next";
import { SitePage } from "@/modules/site/components/site-page";
import { shareMeta } from "@/modules/site/share-meta";

const TITLE = "Ledge, the everyday ledger";
const DESCRIPTION =
  "Your day and your money, in one calm place: tasks, plans, money and a daily journal that already know about each other. Free to start.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  ...shareMeta({ title: TITLE, description: DESCRIPTION, path: "/" }),
};

/**
 * The public page about Ledge. Signed-out visitors to / see it (src/proxy.ts rewrites / here);
 * signed-in people get Home at / as before.
 */
export default function WelcomePage() {
  return <SitePage />;
}
