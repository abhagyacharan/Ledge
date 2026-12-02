import type { Metadata } from "next";
import { SitePage } from "@/modules/site/components/site-page";

export const metadata: Metadata = {
  title: { absolute: "Ledge, the everyday ledger" },
  description:
    "Your day and your money, in one calm place: tasks, plans, money and a daily journal that already know about each other. Free to start.",
};

/**
 * The public page about Ledge. Signed-out visitors to / see it (src/proxy.ts rewrites / here);
 * signed-in people get Home at / as before.
 */
export default function WelcomePage() {
  return <SitePage />;
}
