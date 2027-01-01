import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { getPushConfig } from "@/server/env";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { connection } from "next/server";
import { APP_DESCRIPTION, APP_NAME } from "@/config/app";
import { shareMeta } from "@/modules/site/share-meta";

// Body text: quiet and neutral, so the content leads.
const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

// Page titles and the big numbers: a grotesque with some character, used sparingly. Without its
// width axis, which makes the file almost twice as big: only the public site's footer uses that
// (src/app/(site)/layout.tsx).
const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

// Money, dates and column heads: the cash-book voice.
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Paint edge to edge on phones so env(safe-area-inset-*) is real; the shell pads its content and
// the floating tab bar away from the notch and the home bar.
export const viewport: Viewport = { viewportFit: "cover" };

/**
 * Read at request time, not at build: the Docker build only knows a placeholder address, and the
 * link preview's picture needs the real https one (BETTER_AUTH_URL) to show on X, WhatsApp and the rest.
 */
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return {
    metadataBase: new URL(process.env.BETTER_AUTH_URL ?? "http://localhost:3000"),
    title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
    description: APP_DESCRIPTION,
    // iPhone "Add to Home Screen": open full screen under the right name (docs/specs/pwa.md).
    appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
    ...shareMeta({ title: "Ledge, the everyday ledger", description: APP_DESCRIPTION, path: "/" }),
  };
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${bricolage.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Dark until the visitor picks otherwise (O, 2026-12-07); System and Light stay in Settings. */}
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster />
        </ThemeProvider>
        <ServiceWorkerRegister pushConfigured={getPushConfig() !== null} />
      </body>
    </html>
  );
}
