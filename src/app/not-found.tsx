import type { Metadata } from "next";
import { NotFoundView } from "@/components/shell/not-found-view";

export const metadata: Metadata = { title: "Page not found" };

/** Any address that does not exist. Themed, so it is not a white page in dark mode. */
export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col">
      <NotFoundView />
    </main>
  );
}
