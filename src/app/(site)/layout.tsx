import { Instrument_Serif } from "next/font/google";
import localFont from "next/font/local";
import "@/modules/site/site.css";

// The site's one extra face: a serif italic for one word per headline (O's Claude Design canvas).
const instrumentSerif = Instrument_Serif({
  variable: "--font-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["italic"],
});

// The footer's big "Ledge." is set narrow, which needs the title font's width axis. A file of its
// own (Google's Latin cut, under the SIL Open Font License), because next/font/google gives every
// version of a font the same name and they would clash. Not preloaded: it is at the very bottom.
const bricolageWidths = localFont({
  variable: "--font-bricolage-widths",
  src: "../../modules/site/fonts/bricolage-grotesque-widths.woff2",
  weight: "200 800",
  preload: false,
});

/** The public pages (/welcome and /install): no sign-in, light or dark with the app's theme, styles from site.css. */
export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <div className={`${instrumentSerif.variable} ${bricolageWidths.variable} flex flex-1 flex-col`}>
      {children}
    </div>
  );
}
